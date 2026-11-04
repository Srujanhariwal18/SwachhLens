import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ShieldX, Phone, Mail, ArrowLeft } from 'lucide-react';

export const InactiveAccountPage: React.FC = () => {
  const { signOut } = useAuth();

  return (
    <div className="max-w-md mx-auto py-12">
      <Card className="p-8 text-center border-rose-300 dark:border-rose-900 shadow-lg">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400 mx-auto mb-4">
          <ShieldX className="w-8 h-8" />
        </div>
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-rose-600">
          Account Status: Inactive (403)
        </span>
        <h1 className="text-2xl font-bold text-foreground mt-1">Account Deactivated</h1>
        <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
          Your municipal monitoring profile has been suspended or marked inactive by municipal administration. 
          You cannot access field operations or dispatch systems until your credentials are reactivated.
        </p>

        <div className="my-6 p-4 rounded-xl bg-secondary/60 border border-border text-left space-y-2 text-xs">
          <span className="font-bold text-foreground block mb-1">Administrative Helpdesk Contact:</span>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Phone className="w-3.5 h-3.5 text-primary" />
            <span>BBMP Zonal Control Room: +91 80 2266 0000</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="w-3.5 h-3.5 text-primary" />
            <span>grievance@bbmp.gov.in</span>
          </div>
        </div>

        <Link
          to="/sign-in"
          onClick={() => signOut()}
        >
          <Button variant="outline" className="w-full gap-2">
            <ArrowLeft className="w-4 h-4" /> Sign In with Different Account
          </Button>
        </Link>
      </Card>
    </div>
  );
};

