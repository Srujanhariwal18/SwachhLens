/**
 * tests/setup.js
 *
 * Global test configuration bootstrap for node:test runner.
 * Ensures consistent test environment and prevents production leaks.
 */

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAILS = process.env.ADMIN_EMAILS || 'admin@example.com';
process.env.STORAGE_BUCKET_URL = process.env.STORAGE_BUCKET_URL || 'https://waste-media.example.com';
