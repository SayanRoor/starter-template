import { beforeEach, describe, expect, it } from 'vitest';
import { validateEnv } from './env';

const VALID_ENV = {
  NODE_ENV: 'development',
  PORT: '4000',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  SESSION_SECRET: 'a'.repeat(32),
  AWS_ACCESS_KEY_ID: 'AKIAIOSFODNN7EXAMPLE',
  AWS_SECRET_ACCESS_KEY: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  AWS_S3_BUCKET: 'my-bucket',
  AWS_REGION: 'us-east-1',
  CORS_ORIGINS: 'http://localhost:3000',
};

const ALL_KEYS = [...Object.keys(VALID_ENV), 'THROTTLE_TTL', 'THROTTLE_LIMIT', 'AWS_S3_ENDPOINT'];

describe('validateEnv', () => {
  beforeEach(() => {
    for (const key of ALL_KEYS) {
      delete process.env[key];
    }
  });

  it('passes with valid env', () => {
    Object.assign(process.env, VALID_ENV);
    const env = validateEnv();
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.DATABASE_URL).toBe(VALID_ENV.DATABASE_URL);
  });

  it('uses defaults for optional values', () => {
    Object.assign(process.env, VALID_ENV);
    delete process.env.PORT;
    delete process.env.NODE_ENV;
    delete process.env.THROTTLE_TTL;

    const env = validateEnv();
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.THROTTLE_TTL).toBe(60);
    expect(env.THROTTLE_LIMIT).toBe(10);
  });

  it('throws when DATABASE_URL is missing', () => {
    Object.assign(process.env, VALID_ENV);
    delete process.env.DATABASE_URL;

    expect(() => validateEnv()).toThrow('Environment validation failed');
    expect(() => validateEnv()).toThrow('DATABASE_URL');
  });

  it('throws when SESSION_SECRET is too short', () => {
    Object.assign(process.env, { ...VALID_ENV, SESSION_SECRET: 'too-short' });

    expect(() => validateEnv()).toThrow('SESSION_SECRET');
  });

  it('throws when AWS_S3_BUCKET is missing', () => {
    Object.assign(process.env, VALID_ENV);
    delete process.env.AWS_S3_BUCKET;

    expect(() => validateEnv()).toThrow('AWS_S3_BUCKET');
  });

  it('rejects invalid NODE_ENV', () => {
    Object.assign(process.env, { ...VALID_ENV, NODE_ENV: 'staging' });

    expect(() => validateEnv()).toThrow('NODE_ENV');
  });

  it('coerces PORT string to number', () => {
    Object.assign(process.env, { ...VALID_ENV, PORT: '3000' });

    const env = validateEnv();
    expect(env.PORT).toBe(3000);
    expect(typeof env.PORT).toBe('number');
  });

  it('accepts optional AWS_S3_ENDPOINT', () => {
    Object.assign(process.env, {
      ...VALID_ENV,
      AWS_S3_ENDPOINT: 'https://minio.example.com:9000',
    });

    const env = validateEnv();
    expect(env.AWS_S3_ENDPOINT).toBe('https://minio.example.com:9000');
  });
});
