import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { CleanupPhotoCard } from './CleanupPhotoCard';

const base = '/reports/field/';
type Worker = { id: string; full_name: string; email: string };
type Task = {
  id: string;
  report_number: string;
  address_description: string;
  latitude: number;
  longitude: number;
  status: string;
  proof_version: string | null;
  worker_id: string | null;
  full_name: string;
  worker_note: string;
  photo_url: string;
  distance_m: number;
  weight_collected_kg: string | number | null;
};
const panel = 'rounded-xl border border-border bg-card p-4 space-y-3 text-sm';
function useWorkers() {
  return useQuery({ queryKey: ['workers'], queryFn: () => apiClient<Worker[]>(base + 'workers') });
}
function useAction(done?: () => void) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ path, body, approve }: { path: string; body?: object; approve?: boolean }) =>
      apiClient(approve ? '/reports/' + path : base + path, {
        method: approve ? 'PATCH' : 'POST',
        body: JSON.stringify(body || {}),
      }),
    onSuccess: () => {
      done?.();
      void cache.invalidateQueries();
    },
  });
}
export function WorkerAccess() {
  const [email, setEmail] = useState('');
  const workers = useWorkers();
  const action = useAction(() => setEmail(''));
  function access(email: string, enabled: boolean) {
    action.mutate({ path: 'workers', body: { email, enabled } });
  }
  return (
    <details className={panel}>
      <summary className="font-semibold cursor-pointer">Manage field workers</summary>
      <p>
        Workers sign in as citizens and find assignments in My Feed. Grant access using their
        registered email.
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          access(email, true);
        }}
      >
        <Input
          type="email"
          required
          aria-label="Worker email"
          placeholder="Registered email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" disabled={action.isPending}>
          Grant access
        </Button>
      </form>
      {workers.data?.map((w) => (
        <div key={w.id} className="flex flex-wrap justify-between gap-2">
          <span>
            {w.full_name} · {w.email}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={action.isPending}
            onClick={() => access(w.email, false)}
          >
            Revoke
          </Button>
        </div>
      ))}
      <p>After revoking access, reassign any unfinished tasks.</p>
      <p role="alert">{action.error?.message || workers.error?.message}</p>
    </details>
  );
}

export function OfficerReview({
  id,
  before,
  close,
}: {
  id: string;
  before?: string | null;
  close: () => void;
}) {
  const task = useQuery({
    queryKey: ['field', id],
    queryFn: () => apiClient<Task>(base + id),
    staleTime: 0,
  });
  const workers = useWorkers();
  const [worker, setWorker] = useState('');
  const [reason, setReason] = useState('');
  const [loaded, setLoaded] = useState('');
  const action = useAction(close);
  const row = task.data;
  if (!row) return <p>{task.error?.message || 'Loading assignment...'}</p>;
  const version = row.proof_version;
  return (
    <section className={panel}>
      <h3 className="font-bold">{row.full_name || 'No worker assigned'}</h3>
      {version ? (
        <>
          <p>
            Officer review · uploaded {row.distance_m} m from pin ·{' '}
            {row.weight_collected_kg == null
              ? 'Weight unavailable'
              : row.weight_collected_kg + ' kg'}
          </p>
          <CleanupPhotoCard
            key={version}
            version={version}
            reportId={id}
            before={before}
            readOnly
            onViewed={() => setLoaded(version)}
          />
          <Button
            disabled={action.isPending || loaded !== version}
            onClick={() =>
              action.mutate({
                approve: true,
                path: id + '/status',
                body: {
                  status: 'resolved',
                  proof_version: version,
                  reason: 'Worker evidence approved by officer',
                },
              })
            }
          >
            Approve and resolve
          </Button>
          <Input
            aria-label="Reason for return"
            maxLength={500}
            placeholder="What needs correcting? (public)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button
            variant="outline"
            disabled={action.isPending || !reason.trim()}
            onClick={() =>
              action.mutate({
                path: id + '/return',
                body: { proof_version: version, reason },
              })
            }
          >
            Request new evidence
          </Button>
        </>
      ) : (
        <>
          <p>{row.worker_note || 'Choose a field worker to begin cleanup.'}</p>
          <select
            className="w-full bg-background p-2 border rounded"
            aria-label="Assign worker"
            value={worker}
            onChange={(e) => setWorker(e.target.value)}
          >
            <option value="">Select worker</option>
            {workers.data?.map((w) => (
              <option key={w.id} value={w.id}>
                {w.full_name} · {w.email}
              </option>
            ))}
          </select>
          <Button
            disabled={!worker || action.isPending}
            onClick={() => action.mutate({ path: id + '/assign', body: { worker_id: worker } })}
          >
            Assign task
          </Button>
        </>
      )}
      <p role="alert">{action.error?.message || workers.error?.message}</p>
    </section>
  );
}

export function WorkerTasks() {
  const { user, role } = useAuth();
  const mine = useQuery({
    queryKey: ['field-mine', user?.id],
    enabled: role === 'citizen',
    queryFn: () => apiClient<{ enabled: boolean; tasks: Task[] }>(base + 'mine'),
    refetchInterval: 60000,
  });
  const action = useAction();
  if (role !== 'citizen') return null;
  if (mine.error) return <p role="alert">Assignments unavailable. {mine.error.message}</p>;
  if (!mine.data?.enabled) return null;
  return (
    <section className={panel}>
      <h2 className="font-bold text-lg">My field assignments ({mine.data.tasks.length})</h2>
      <p role="alert">{action.error?.message}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {mine.data.tasks.map((t) => (
          <article key={t.id} className={panel}>
            <a className="underline font-bold" href={'/track/' + t.report_number}>
              {t.report_number}
            </a>
            <p>{t.address_description}</p>
            <a
              className="underline"
              target="_blank"
              rel="noreferrer"
              href={
                'https://www.google.com/maps/dir/?api=1&destination=' +
                t.latitude +
                ',' +
                t.longitude
              }
            >
              Directions to pin
            </a>
            <WorkerAttendance id={t.id} />
            <p>{t.proof_version ? 'Awaiting officer approval' : t.worker_note}</p>
            {t.status === 'assigned' ? (
              <Button
                disabled={action.isPending}
                onClick={() => action.mutate({ path: t.id + '/start' })}
              >
                Start cleanup
              </Button>
            ) : (
              !t.proof_version && (
                <CleanupPhotoCard
                  worker
                  initialWeight={t.weight_collected_kg}
                  reportId={t.id}
                  before={t.photo_url}
                />
              )
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function WorkerAttendance({ id }: { id: string }) {
  const action = useMutation({
    mutationFn: async () => {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('GPS is unavailable on this device.'));
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 20000,
        });
      });
      const { latitude, longitude, accuracy } = position.coords;
      return apiClient<{ checked_in_at: string; distance_m: number }>(base + id + '/check-in', {
        method: 'POST',
        body: JSON.stringify({ latitude, longitude, accuracy }),
      });
    },
  });
  return (
    <div className="space-y-2">
      <Button variant="outline" disabled={action.isPending} onClick={() => action.mutate()}>
        {action.isPending ? 'Getting precise GPS...' : 'Check in at incident'}
      </Button>
      <p role="status">
        {action.data && 'Attendance saved · ' + action.data.distance_m + ' m from incident'}
      </p>
      <p role="alert">{action.error?.message}</p>
    </div>
  );
}
