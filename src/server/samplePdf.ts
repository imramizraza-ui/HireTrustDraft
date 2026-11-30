function escapePdfText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function buildSimplePdfBuffer(lines: string[]): Buffer {
  const textOps = lines
    .map((line, index) => {
      const y = 740 - index * 22;
      return `BT /F1 11 Tf 56 ${y} Td (${escapePdfText(line)}) Tj ET`;
    })
    .join('\n');

  const streamContent = `${textOps}\n`;

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}endstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

export function generateDemoSampleOfferPdf(
  kind: 'verified' | 'suspicious' | 'duplicate'
): { fileName: string; buffer: Buffer } {
  if (kind === 'verified') {
    return {
      fileName: 'Sample_Vanguard_Verified_Offer.pdf',
      buffer: buildSimplePdfBuffer([
        'VANGUARD CLOUD SYSTEMS PVT LTD (SIMULATED DEMO DOCUMENT)',
        'CIN: U72900KA2021PTC148201 | Bellandur, Bengaluru 560103',
        'Official Offer of Employment',
        'Date: November 30, 2026',
        'Candidate Name: Aarav Sharma',
        'Designation: Software Engineer II',
        'Work Location: Bengaluru',
        'Annual CTC: INR 2400000 (Fixed: INR 2040000, Variable: INR 360000)',
        'Joining Date: 2026-12-15',
        'HR Contact: Meera Nair',
        'Corporate Email: hr@vanguardcloud.demo',
        'Phone: +91-80-4100-9200',
        'Authorized Signatory: Meera Nair, Senior Talent Acquisition Partner',
        'No upfront fee or deposit is required for onboarding.',
      ]),
    };
  }

  if (kind === 'duplicate') {
    return {
      fileName: 'Sample_Kestrel_Duplicate_Offer.pdf',
      buffer: buildSimplePdfBuffer([
        'KESTREL SEMICONDUCTOR INDIA (SIMULATED DEMO DOCUMENT)',
        'HITEC City Phase II, Hyderabad 500081',
        'Employment Offer Letter',
        'Candidate Name: Rohan Mehta',
        'Designation: Data Scientist',
        'Annual CTC: INR 1950000 (Fixed: INR 1700000, Variable: INR 250000)',
        'Joining Date: 2027-01-11',
        'HR Contact: Priya Menon',
        'Corporate Email: careers@kestrelsemi.demo',
        'Authorized Signatory: Priya Menon, HR Operations Manager',
      ]),
    };
  }

  return {
    fileName: 'Sample_Suspicious_Impersonation_Offer.pdf',
    buffer: buildSimplePdfBuffer([
      'VANGUARD CLOUD SYSTEMS - URGENT HIRING DESK (SIMULATED SCAM EXAMPLE)',
      'Offer Letter of Employment',
      'Candidate Name: Aarav Sharma',
      'Designation: Principal Cloud Architect',
      'Annual CTC: INR 4800000 (100% Fixed)',
      'Joining Date: 2026-12-05',
      'HR Contact: Rajesh Kumar',
      'Email: vanguard.hiring.desk@gmail.com',
      'IMPORTANT: Pay a refundable security deposit of INR 8500 via UPI',
      'within 24 hours for laptop dispatch and onboarding kit processing.',
      'No corporate CIN or verified office signature included.',
    ]),
  };
}
