import { createClient } from '@supabase/supabase-js';

let customStorageClient = null;

export function setStorageClient(client) {
  customStorageClient = client;
}

export function resetStorageClient() {
  customStorageClient = null;
}

export function getStorageClient() {
  if (customStorageClient) {
    return customStorageClient;
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && key) {
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  // In test mode, provide an internal mock storage client if not explicitly configured
  if (process.env.NODE_ENV === 'test') {
    const bucketBase = (process.env.STORAGE_BUCKET_URL || 'https://waste-media.example.com').replace(/\/+$/, '');
    return {
      storage: {
        from(bucketName) {
          return {
            async createSignedUploadUrl(path) {
              const signed_url = `${bucketBase}/${bucketName}/${path}?token=mock_upload_token`;
              return {
                data: {
                  path,
                  signedUrl: signed_url,
                  token: 'mock_upload_token',
                },
                error: null,
              };
            },
            async createSignedUrl(path, expiresIn = 3600) {
              const signed_url = `${bucketBase}/${bucketName}/${path}?token=mock_read_token&exp=${expiresIn}`;
              return {
                data: {
                  signedUrl: signed_url,
                },
                error: null,
              };
            },
            async list(_folder) {
              return {
                data: [{ name: 'file.jpg', id: 'mock-id' }],
                error: null,
              };
            },
          };
        },
      },
    };
  }

  return null;
}
