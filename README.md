# ZATCA Fatoora Phase 1 & 2 TLV QR Encoder, Decoder & Validator API

Bulk **encode**, **decode**, and **validate** Saudi Arabia **ZATCA (Fatoora) Phase 1 & Phase 2** e-invoice TLV Base64 QR codes offline — fast, accurate, zero scraping, full Arabic UTF-8 support, optional SVG QR generation, and ready for **n8n, Make, Zapier, REST API, and AI agents (MCP)**.

## What this Actor does
- **Encodes** invoice fields (Tags 1–5 for Phase 1, Tags 6–9 for Phase 2) into spec-compliant ZATCA TLV Base64 strings.
- **Decodes** Base64 TLV QR codes back into clean JSON fields and per-tag byte lengths (supports Arabic & English UTF-8 names correctly).
- **Validates** Saudi 15-digit VAT format (`3XXXXXXXXXXXXX3`), ISO-8601 timestamps, numeric totals, `vatTotal <= invoiceTotal`, 15% VAT math warnings, TLV truncation/lengths (max 255 bytes/tag), and optional strict Phase 2 checks (Tags 6–8).
- **Generates SVG QR images** (`qrSvg`) when `generateQrSvg: true`.
- **100% offline & deterministic** — no headless browser, no proxies, minimal memory, near-instant execution.

## Input example
```json
{
  "mode": "auto",
  "strictPhase2": false,
  "generateQrSvg": false,
  "items": [
    {
      "sellerName": "شركة الرياض للتقنية",
      "vatNumber": "310122393500003",
      "timestamp": "2026-12-26T10:30:00Z",
      "invoiceTotal": "115.00",
      "vatTotal": "15.00"
    }
  ]
}
```

## Output example
```json
{
  "index": 0,
  "action": "encode",
  "valid": true,
  "phaseDetected": "phase1",
  "qrBase64": "ASTYtNix2YPYqSDYp9mE2LHZitin2LYg2YTZhNiq2YLZhtmK2KkCDzMxMDEyMjM5MzUwMDAwMwMUMjAyNi0xMi0yNlQxMDozMDowMFoEBjExNS4wMAUFMTUuMDA=",
  "fields": {
    "sellerName": "شركة الرياض للتقنية",
    "vatNumber": "310122393500003",
    "timestamp": "2026-12-26T10:30:00Z",
    "invoiceTotal": "115.00",
    "vatTotal": "15.00"
  },
  "tags": [ ... ],
  "errors": [],
  "warnings": []
}
```

## Pricing (Pay-Per-Event)
- `actor-start`: **$0.001** per run
- `qr-processed`: **$0.002** per processed invoice/QR item ($2.00 per 1,000 items)

**Worked example:** Encoding & validating **1,000 invoices** in one batch = `$0.001 + (1,000 × $0.002) = $2.001` (plus negligible platform compute).

## Known limitations
- Validates TLV structure, field formats, and presence of Phase 2 cryptographic tags (Tags 6–9). Full ECDSA cryptographic signature verification against ZATCA's CSID certificate authority is outside offline TLV format checking.
- Each individual TLV tag value is limited to 255 bytes per standard 1-byte TLV length encoding.

## Integrations
- **Apify MCP Server (`mcp.apify.com`)**: Automatically discoverable as an AI agent tool using the typed input and dataset schemas.
- **n8n / Make / REST API**: Trigger directly via the Apify node or `POST https://api.apify.com/v2/acts/<YOUR_USERNAME>~zatca-qr-validator-encoder/run-sync-get-dataset-items`.

## Custom integrations
Need a custom ZATCA, ERP, Salla, or GCC data pipeline built for your business? Reach out via the contact details on the developer profile.
