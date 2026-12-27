import { joinApiUrl, validateServerUrl } from '../src/core/url-validation';

describe('url-validation', () => {
  it('accepts https URLs and normalizes trailing slashes', () => {
    const res = validateServerUrl('https://playarena.example.com///');
    expect(res.valid).toBe(true);
    expect(res.normalized).toBe('https://playarena.example.com');
  });

  it('accepts LAN http URLs with ports', () => {
    const res = validateServerUrl('http://192.168.1.45:3000/');
    expect(res.valid).toBe(true);
    expect(res.normalized).toBe('http://192.168.1.45:3000');
  });

  it('prepends https when scheme is omitted', () => {
    const res = validateServerUrl('playarena.local:4000');
    expect(res.valid).toBe(true);
    expect(res.normalized).toBe('https://playarena.local:4000');
  });

  it('rejects empty or non-http schemes', () => {
    expect(validateServerUrl('   ').valid).toBe(false);
    expect(validateServerUrl('ftp://playarena.local').valid).toBe(false);
  });

  it('joins base URLs and API paths cleanly', () => {
    expect(joinApiUrl('https://playarena.example.com/', 'api/tv/pairings')).toBe(
      'https://playarena.example.com/api/tv/pairings'
    );
  });
});
