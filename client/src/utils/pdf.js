// PDF Generation utility using jsPDF + autoTable
import jsPDF from 'jspdf';
import 'jspdf-autotable';

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const PRIMARY = [27, 79, 138];
const LIGHT   = [235, 242, 251];

function addHeader(doc, company, title) {
  const pageW = doc.internal.pageSize.width;
  // Header bar
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageW, 28, 'F');
  // Logo (if available)
  if (company.logo) {
    try { doc.addImage(company.logo, 'PNG', 12, 4, 20, 20); } catch {}
  }
  // Company name
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13); doc.setFont('helvetica','bold');
  doc.text(company.nom || 'Organisation', company.logo ? 36 : 14, 14);
  doc.setFontSize(9); doc.setFont('helvetica','normal');
  doc.text(company.adresse || '', company.logo ? 36 : 14, 21);
  // Title right
  doc.setFontSize(15); doc.setFont('helvetica','bold');
  doc.text(title.toUpperCase(), pageW - 14, 16, { align: 'right' });
  // Date
  doc.setFontSize(8); doc.setFont('helvetica','normal');
  doc.text(new Date().toLocaleDateString('fr-FR',{year:'numeric',month:'long',day:'numeric'}), pageW - 14, 23, { align:'right'});
  doc.setTextColor(0, 0, 0);
}

function addFooter(doc) {
  const pageCount = doc.internal.getNumberOfPages();
  const pageW = doc.internal.pageSize.width;
  const pageH = doc.internal.pageSize.height;
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(220, 220, 220);
    doc.line(14, pageH - 14, pageW - 14, pageH - 14);
    doc.setFontSize(7); doc.setTextColor(150, 150, 150);
    doc.text(`Généré le ${new Date().toLocaleDateString('fr-FR')}`, 14, pageH - 8);
    doc.text(`Page ${i} / ${pageCount}`, pageW - 14, pageH - 8, { align: 'right' });
  }
}

// ── Payslip PDF ───────────────────────────────────────────────────────────────
export function generatePayslipPDF(emp, payroll, company) {
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.width;
  addHeader(doc, company, 'Fiche de Paie');

  // Employee info box
  doc.setFillColor(...LIGHT);
  doc.roundedRect(14, 34, pageW - 28, 32, 3, 3, 'F');
  
  if (emp.photo) {
    try { doc.addImage(emp.photo, 'JPEG', 17, 37, 24, 24); } catch {}
  }
  const tx = emp.photo ? 45 : 18;
  doc.setFontSize(13); doc.setFont('helvetica','bold'); doc.setTextColor(...PRIMARY);
  doc.text(emp.nom || '—', tx, 43);
  doc.setFontSize(9); doc.setFont('helvetica','normal'); doc.setTextColor(80,80,80);
  doc.text(`Matricule: ${emp.matricule || '—'}  |  Poste: ${emp.poste || '—'}`, tx, 50);
  doc.text(`Département: ${emp.departement || '—'}  |  CNSS: ${emp.numeroCNSS || '—'}`, tx, 56);
  doc.text(`Période: ${MONTHS[(payroll.mois||1)-1] || '—'} ${payroll.annee || '—'}`, tx, 62);

  // Payroll details
  const rows = [
    ['Salaire de base', Number(payroll.salaire_base||0).toLocaleString('fr-MA') + ' DH'],
    ['Primes & Avantages', '+' + Number(payroll.primes||0).toLocaleString('fr-MA') + ' DH'],
    ['Heures supplémentaires', '+' + Number(payroll.heures_sup||0).toLocaleString('fr-MA') + ' DH'],
    ['Allocations familiales', '+' + Number(payroll.allocations||0).toLocaleString('fr-MA') + ' DH'],
    ['Retenues / Absences', '-' + Number(payroll.deductions||0).toLocaleString('fr-MA') + ' DH'],
    ['Avances sur salaire', '-' + Number(payroll.avances||0).toLocaleString('fr-MA') + ' DH'],
  ];

  doc.autoTable({
    startY: 72,
    head: [['Élément', 'Montant']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: PRIMARY, textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [50,50,50] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
    alternateRowStyles: { fillColor: [248,250,252] },
  });

  const finalY = doc.lastAutoTable.finalY + 6;
  const net = Number(payroll.net_a_payer || 0);
  doc.setFillColor(...PRIMARY);
  doc.roundedRect(14, finalY, pageW - 28, 14, 2, 2, 'F');
  doc.setTextColor(255,255,255); doc.setFontSize(12); doc.setFont('helvetica','bold');
  doc.text('NET À PAYER', 20, finalY + 9);
  doc.text(net.toLocaleString('fr-MA') + ' DH', pageW - 18, finalY + 9, { align: 'right' });

  // Observations
  if (payroll.observations) {
    doc.setTextColor(80,80,80); doc.setFontSize(8); doc.setFont('helvetica','normal');
    doc.text('Observations: ' + payroll.observations, 14, finalY + 22);
  }

  // Signatures
  const sigY = finalY + 36;
  doc.setTextColor(0,0,0); doc.setFontSize(9);
  doc.text('Signature de l\'employé(e)', 30, sigY, { align: 'center' });
  doc.line(14, sigY + 14, 64, sigY + 14);
  doc.text('Cachet & Signature', pageW - 30, sigY, { align: 'center' });
  doc.line(pageW - 64, sigY + 14, pageW - 14, sigY + 14);

  addFooter(doc);
  doc.save(`fiche_paie_${emp.nom?.replace(/\s+/g,'_')}_${payroll.mois}_${payroll.annee}.pdf`);
}

// ── Salary Receipt Sheet (annual) ─────────────────────────────────────────────
export function generateSalaryReceiptPDF(emp, payrollData, company) {
  const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.width;
  addHeader(doc, company, 'Feuille de Réception des Salaires');

  // Employee info
  doc.setFillColor(...LIGHT);
  doc.roundedRect(14, 34, 100, 20, 2, 2, 'F');
  doc.setFontSize(11); doc.setFont('helvetica','bold'); doc.setTextColor(...PRIMARY);
  doc.text(emp.nom || '—', 18, 42);
  doc.setFontSize(8); doc.setFont('helvetica','normal'); doc.setTextColor(80,80,80);
  doc.text(`Poste: ${emp.poste||'—'}  |  Matricule: ${emp.matricule||'—'}`, 18, 49);

  const rows = MONTHS.map((m, i) => {
    const pr = payrollData.find(p => p.mois === i + 1);
    return [m, pr ? Number(pr.net_a_payer||0).toLocaleString('fr-MA') + ' DH' : '—', '', ''];
  });

  doc.autoTable({
    startY: 60,
    head: [['Mois', 'Montant (DH)', 'Date de réception', 'Signature']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: PRIMARY, textColor: 255, fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 8, minCellHeight: 11 },
    columnStyles: { 0:{fontStyle:'bold'}, 1:{halign:'right'}, 3:{minCellWidth: 50} },
    margin: { left: 14, right: 14 },
  });

  addFooter(doc);
  doc.save(`reception_salaires_${emp.nom?.replace(/\s+/g,'_')}.pdf`);
}

// ── Bank Transfer Order ───────────────────────────────────────────────────────
export function generateVirementPDF(rows, company, month, year) {
  const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.width;
  addHeader(doc, company, 'Ordre de Virement Bancaire');

  const mLabel = `${MONTHS[month-1]} ${year}`;
  doc.setFontSize(10); doc.setFont('helvetica','normal');
  doc.text('Nous vous prions de bien vouloir effectuer le virement des montants ci-dessous au profit des salariés concernés.', 14, 34);

  if (company.nomBanqueSociete || company.ribSociete) {
    doc.setFillColor(...LIGHT);
    doc.roundedRect(14, 38, 180, 10, 2, 2, 'F');
    doc.setFontSize(8.5); doc.setTextColor(...PRIMARY);
    doc.text(`Banque: ${company.nomBanqueSociete||'—'}  |  Compte: ${company.ribSociete||'—'}  |  Période: ${mLabel}`, 18, 44);
    doc.setTextColor(0,0,0);
  }

  const total = rows.reduce((s,r) => s + Number(r.montant||0), 0);
  const body = rows.map((r, i) => [i+1, r.nom, r.nomBanque||'—', r.rib||'—', Number(r.montant||0).toLocaleString('fr-MA') + ' DH']);
  body.push(['', '', '', 'TOTAL', total.toLocaleString('fr-MA') + ' DH']);

  doc.autoTable({
    startY: 52,
    head: [['N°', 'Nom & Prénom', 'Banque', 'RIB', 'Montant']],
    body,
    theme: 'grid',
    headStyles: { fillColor: PRIMARY, textColor: 255, fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 0:{halign:'center',cellWidth:10}, 4:{halign:'right', fontStyle:'bold'} },
    margin: { left: 14, right: 14 },
    didParseCell: (d) => {
      if (d.row.index === body.length - 1) {
        d.cell.styles.fillColor = PRIMARY;
        d.cell.styles.textColor = [255,255,255];
        d.cell.styles.fontStyle = 'bold';
      }
    },
  });

  const finalY = doc.lastAutoTable.finalY + 14;
  doc.setFontSize(9);
  doc.text('Cachet & Signature de l\'Employeur', pageW - 30, finalY, { align: 'center' });
  doc.line(pageW - 80, finalY + 16, pageW - 14, finalY + 16);

  addFooter(doc);
  doc.save(`ordre_virement_${MONTHS[month-1]}_${year}.pdf`);
}

// ── Attendance Sheet ──────────────────────────────────────────────────────────
export function generateAttendancePDF(employees, date, company, site) {
  const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.width;
  const label = site && site !== 'Tous' ? ` — Site: ${site}` : '';
  addHeader(doc, company, `Feuille de Présence${label}`);

  const dateStr = date ? new Date(date).toLocaleDateString('fr-FR',{weekday:'long',year:'numeric',month:'long',day:'numeric'}) : '';
  doc.setFontSize(9); doc.text(`Date: ${dateStr}  |  Effectif: ${employees.length}`, 14, 34);

  const rows = employees.map((e, i) => [i+1, e.nom, e.departement||'—', '', '', '']);
  doc.autoTable({
    startY: 40,
    head: [['N°', 'Nom & Prénom', 'Département', 'Entrée (Signature)', 'Sortie (Signature)', 'Observations']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: PRIMARY, textColor: 255, fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 8, minCellHeight: 12 },
    columnStyles: { 0:{halign:'center',cellWidth:10}, 3:{cellWidth:60}, 4:{cellWidth:60} },
    margin: { left: 14, right: 14 },
  });

  addFooter(doc);
  doc.save(`feuille_presence_${date||'date'}.pdf`);
}

// ── Work Certificate ──────────────────────────────────────────────────────────
export function generateAttestationPDF(emp, company, objet) {
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.width;
  addHeader(doc, company, 'Attestation de Travail');

  const dateRef = emp.dateDeclarationCNSS
    ? new Date(emp.dateDeclarationCNSS).toLocaleDateString('fr-FR')
    : (emp.dateEmbauche ? new Date(emp.dateEmbauche).toLocaleDateString('fr-FR') : '—');
  const today = new Date().toLocaleDateString('fr-FR',{year:'numeric',month:'long',day:'numeric'});

  doc.setFontSize(11); doc.setFont('helvetica','normal'); doc.setTextColor(50,50,50);
  const civilite = emp.sexe === 'F' ? 'Madame' : 'Monsieur';
  const lines = [
    '',
    `Le soussigné, ${company.nom}, certifie par la présente que :`,
    '',
    `${civilite} ${emp.nom}, titulaire de la CIN N° ${emp.cin||'—'},`,
    `${emp.numeroCNSS ? `affilié(e) à la CNSS sous le N° ${emp.numeroCNSS},` : ''}`,
    `est employé(e) au sein de notre structure en qualité de ${emp.poste||'—'},`,
    `au département ${emp.departement||'—'}, et ce depuis le ${dateRef}.`,
    '',
    objet ? `Cette attestation est délivrée pour : ${objet}.` :
             'Cette attestation est délivrée pour servir et valoir ce que de droit.',
    '',
    `Fait Rabat, le ${today}.`,
  ];
  let y = 38;
  lines.forEach(l => { doc.text(l, 20, y, { maxWidth: pageW - 40 }); y += 7; });

  // Signature
  doc.setFontSize(9);
  doc.text('Cachet & Signature', pageW - 30, y + 30, { align: 'center' });
  doc.line(pageW - 70, y + 44, pageW - 14, y + 44);

  addFooter(doc);
  doc.save(`attestation_${emp.nom?.replace(/\s+/g,'_')}.pdf`);
}

// ── Warning Letter (Arabic) ───────────────────────────────────────────────────
export function generateWarningPDF(emp, company, type, date, content) {
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  // Arabic documents open RTL in browser — for PDF we use image-based approach
  // or simply structure the content in a readable format
  const pageW = doc.internal.pageSize.width;
  addHeader(doc, company, 'إنذار');

  doc.setFontSize(10); doc.setFont('helvetica','normal');
  const info = [
    `الاسم: ${emp.nom}`,
    `المنصب: ${emp.poste||'—'}`,
    `النوع: ${type}`,
    `التاريخ: ${date || new Date().toLocaleDateString('fr-FR')}`,
  ];
  let y = 36;
  info.forEach(l => { doc.text(l, pageW - 20, y, { align: 'right' }); y += 7; });
  doc.text(content || '', 20, y + 4, { maxWidth: pageW - 40 });

  addFooter(doc);
  doc.save(`indar_${emp.nom?.replace(/\s+/g,'_')}.pdf`);
}

export const MONTHS_FR = MONTHS;
