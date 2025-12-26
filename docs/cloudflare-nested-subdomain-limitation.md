# Cloudflare Nested Subdomain SSL Limitation

## Issue

Cloudflare's free Universal SSL certificates only cover:
- `example.com` (apex)
- `*.example.com` (single-level wildcard)

They do NOT cover nested/multi-level subdomains like:
- `sub.sub.example.com`
- `*.k8s.vanderlyn.house`

## Symptoms

When accessing a nested subdomain through Cloudflare (proxied DNS or tunnel):
- `SSL_ERROR_NO_CYPHER_OVERLAP` in browser
- `sslv3 alert handshake failure` from curl
- `openssl s_client` shows "no peer certificate available"

## Root Cause

Cloudflare edge has no certificate to present for the nested subdomain hostname.

## Solutions

### Option 1: Advanced Certificate Manager ($10/month)
- Purchase ACM add-on in Cloudflare dashboard
- Enable Total TLS, or
- Manually add nested subdomains to an advanced certificate
- Supports wildcards like `*.k8s.vanderlyn.house`

### Option 2: Flatten subdomain structure (Free)
Instead of: `armillary.k8s.vanderlyn.house`
Use: `armillary-k8s.vanderlyn.house` or `armillary.vanderlyn.house`

Single-level subdomains are covered by Universal SSL.

### Option 3: Use a different domain
If you have multiple domains, use one with a simpler subdomain structure for the affected services.

## Decision for Armillary

Using `armillary.vanderlyn.house` instead of `armillary.k8s.vanderlyn.house` to avoid the $10/month ACM cost.

## References

- [Cloudflare Advanced Certificate Manager](https://developers.cloudflare.com/ssl/edge-certificates/advanced-certificate-manager/)
- [Multi-level subdomain SSL discussion](https://community.cloudflare.com/t/multi-level-sub-domain-ssl-support-eg-sub-sub-domain-com/720098)
