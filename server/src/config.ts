const need = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return value;
};

export const config = () => {
  const jwtSecret = need('JWT_SECRET');
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  return {
    port: Number(process.env.PORT ?? 3000),
    databaseUrl: need('DATABASE_URL'),
    jwtSecret,
    /** Web addresses allowed to call the API, comma separated. */
    origins: (process.env.CORS_ORIGINS ?? 'http://localhost:4200').split(',').map(s => s.trim()),
    /** The API's own address as browsers reach it, used in picture links. */
    publicUrl: (process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 3000}`).replace(/\/$/, ''),
    /** The website's address, used in links shared from it. */
    siteUrl: (process.env.SITE_URL ?? (process.env.CORS_ORIGINS ?? 'http://localhost:4200').split(',')[0]).trim().replace(/\/$/, ''),
    filesDir: process.env.FILES_DIR ?? 'data/files',
    /** Set to keep pictures in S3 instead of on this server's disk. */
    s3Bucket: process.env.S3_BUCKET || '',
    s3Endpoint: process.env.S3_ENDPOINT || '',
    founderPassword: process.env.FOUNDER_PASSWORD,
    adminPassword: process.env.ADMIN_PASSWORD,
  };
};
