import { PDFDocument, rgb, StandardFonts, PDFPage } from 'pdf-lib';
import type { Lease } from './leases.service';
import type { LeaseTemplateData } from '@/pages/LeaseTemplatePage';
import { supabase } from '@/lib/supabase';

/**
 * Stamp a signature onto the PDF and save new version
 * This is called when tenant or landlord signs
 */
export async function stampSignatureOnPDF(
  leaseId: string,
  pdfUrl: string,
  signatureDataUrl: string,
  signerName: string,
  signerRole: 'tenant' | 'landlord'
): Promise<string> {
  try {
    console.log('[PDF] Stamping signature...', { leaseId, signerRole, pdfUrl });

    // Fetch the current PDF
    const response = await fetch(pdfUrl);
    if (!response.ok) {
      throw new Error('Failed to fetch PDF');
    }

    const existingPdfBytes = await response.arrayBuffer();
    const pdfDoc = await PDFDocument.load(existingPdfBytes);

    // Get the last page
    const pages = pdfDoc.getPages();
    const lastPage = pages[pages.length - 1];
    const { width, height } = lastPage.getSize();

    // Load fonts
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    // Prepare signature image
    let imageData = signatureDataUrl;
    if (imageData.startsWith('data:image')) {
      imageData = imageData.split(',')[1];
    }
    const imageBytes = Uint8Array.from(atob(imageData), c => c.charCodeAt(0));
    const signatureImage = await pdfDoc.embedPng(imageBytes);
    const imgDims = signatureImage.scale(0.15); // Smaller scale for stamp

    // Calculate positions
    const margin = 40;
    const blockWidth = (width - margin * 3) / 2;
    const blockHeight = 80;
    const yPosition = margin;

    const tenantX = margin;
    const landlordX = margin * 2 + blockWidth;

    const xPosition = signerRole === 'tenant' ? tenantX : landlordX;

    // Draw signature block background
    lastPage.drawRectangle({
      x: xPosition,
      y: yPosition,
      width: blockWidth,
      height: blockHeight,
      borderColor: rgb(0.7, 0.7, 0.7),
      borderWidth: 1,
    });

    // Draw role label
    const roleLabel = signerRole === 'tenant' ? 'TENANT SIGNATURE' : 'LANDLORD SIGNATURE';
    lastPage.drawText(roleLabel, {
      x: xPosition + 5,
      y: yPosition + blockHeight - 15,
      size: 8,
      font: fontBold,
      color: rgb(0, 0, 0),
    });

    // Draw name
    lastPage.drawText(`Name: ${signerName}`, {
      x: xPosition + 5,
      y: yPosition + blockHeight - 30,
      size: 7,
      font: font,
      color: rgb(0, 0, 0),
    });

    // Draw signature image
    lastPage.drawImage(signatureImage, {
      x: xPosition + 5,
      y: yPosition + 35,
      width: imgDims.width,
      height: imgDims.height,
    });

    // Draw date
    const dateStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    lastPage.drawText(`Date: ${dateStr}`, {
      x: xPosition + 5,
      y: yPosition + 5,
      size: 7,
      font: font,
      color: rgb(0, 0, 0),
    });

    // Save the PDF
    const pdfBytes = await pdfDoc.save();
    const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });

    // Upload to storage
    const fileName = `leases_signed/${leaseId}/${Date.now()}_${signerRole}.pdf`;

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(fileName, pdfBlob, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadError) {
      console.error('[PDF] Upload error:', uploadError);
      throw uploadError;
    }

    // Get public URL
    const { data } = supabase.storage
      .from('documents')
      .getPublicUrl(fileName);

    console.log('[PDF] Signature stamped successfully:', data.publicUrl);
    return data.publicUrl;
  } catch (error) {
    console.error('[PDF] Error stamping signature:', error);
    throw error;
  }
}

/**
 * Download and add signatures to the uploaded PDF
 * This preserves the custom content the landlord created
 */
export async function downloadSignedUploadedPDF(lease: Lease): Promise<Blob> {
  try {
    // Fetch the uploaded PDF
    if (!lease.lease_document_url) {
      throw new Error('No lease document uploaded');
    }

    const response = await fetch(lease.lease_document_url);
    if (!response.ok) {
      throw new Error('Failed to fetch lease document');
    }

    const existingPdfBytes = await response.arrayBuffer();
    const pdfDoc = await PDFDocument.load(existingPdfBytes);

    // Add a new signature page at the end
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const sigPage = pdfDoc.addPage([595, 842]); // A4 size
    const { width, height } = sigPage.getSize();
    const margin = 50;
    let yPosition = height - margin;

    // Title
    sigPage.drawText('SIGNATURE PAGE', {
      x: margin,
      y: yPosition,
      size: 16,
      font: fontBold,
      color: rgb(0, 0, 0),
    });
    yPosition -= 40;

    sigPage.drawText('This Lease Agreement has been signed by both parties:', {
      x: margin,
      y: yPosition,
      size: 10,
      font: font,
      color: rgb(0.3, 0.3, 0.3),
    });
    yPosition -= 50;

    // Tenant Signature Section
    sigPage.drawText('TENANT', {
      x: margin,
      y: yPosition,
      size: 12,
      font: fontBold,
      color: rgb(0, 0, 0),
    });
    yPosition -= 25;

    sigPage.drawText(`Name: ${lease.tenant?.full_name || 'N/A'}`, {
      x: margin,
      y: yPosition,
      size: 10,
      font: font,
      color: rgb(0, 0, 0),
    });
    yPosition -= 20;

    if (lease.tenant_signature_data) {
      try {
        let imageData = lease.tenant_signature_data;
        if (imageData.startsWith('data:image')) {
          imageData = imageData.split(',')[1];
        }
        const imageBytes = Uint8Array.from(atob(imageData), c => c.charCodeAt(0));
        const signatureImage = await pdfDoc.embedPng(imageBytes);
        const imgDims = signatureImage.scale(0.3);

        sigPage.drawImage(signatureImage, {
          x: margin,
          y: yPosition - imgDims.height,
          width: imgDims.width,
          height: imgDims.height,
        });
        yPosition -= imgDims.height + 10;
      } catch (error) {
        console.error('Error embedding tenant signature:', error);
        sigPage.drawText('[Signature on file]', {
          x: margin,
          y: yPosition,
          size: 10,
          font: font,
          color: rgb(0, 0, 0),
        });
        yPosition -= 20;
      }
    } else {
      sigPage.drawText('Signature: _____________________', {
        x: margin,
        y: yPosition,
        size: 10,
        font: font,
        color: rgb(0, 0, 0),
      });
      yPosition -= 20;
    }

    if (lease.tenant_signed_at) {
      sigPage.drawText(`Date: ${new Date(lease.tenant_signed_at).toLocaleDateString()}`, {
        x: margin,
        y: yPosition,
        size: 10,
        font: font,
        color: rgb(0, 0, 0),
      });
    }
    yPosition -= 60;

    // Landlord Signature Section
    sigPage.drawText('LANDLORD', {
      x: margin,
      y: yPosition,
      size: 12,
      font: fontBold,
      color: rgb(0, 0, 0),
    });
    yPosition -= 25;

    sigPage.drawText('Name: [Landlord Name]', {
      x: margin,
      y: yPosition,
      size: 10,
      font: font,
      color: rgb(0, 0, 0),
    });
    yPosition -= 20;

    if (lease.landlord_signature_data) {
      try {
        let imageData = lease.landlord_signature_data;
        if (imageData.startsWith('data:image')) {
          imageData = imageData.split(',')[1];
        }
        const imageBytes = Uint8Array.from(atob(imageData), c => c.charCodeAt(0));
        const signatureImage = await pdfDoc.embedPng(imageBytes);
        const imgDims = signatureImage.scale(0.3);

        sigPage.drawImage(signatureImage, {
          x: margin,
          y: yPosition - imgDims.height,
          width: imgDims.width,
          height: imgDims.height,
        });
        yPosition -= imgDims.height + 10;
      } catch (error) {
        console.error('Error embedding landlord signature:', error);
        sigPage.drawText('[Signature on file]', {
          x: margin,
          y: yPosition,
          size: 10,
          font: font,
          color: rgb(0, 0, 0),
        });
        yPosition -= 20;
      }
    } else {
      sigPage.drawText('Signature: _____________________', {
        x: margin,
        y: yPosition,
        size: 10,
        font: font,
        color: rgb(0, 0, 0),
      });
      yPosition -= 20;
    }

    if (lease.landlord_signed_at) {
      sigPage.drawText(`Date: ${new Date(lease.landlord_signed_at).toLocaleDateString()}`, {
        x: margin,
        y: yPosition,
        size: 10,
        font: font,
        color: rgb(0, 0, 0),
      });
    }

    // Save the PDF
    const pdfBytes = await pdfDoc.save();
    return new Blob([pdfBytes], { type: 'application/pdf' });
  } catch (error) {
    console.error('Error adding signatures to uploaded PDF:', error);
    throw error;
  }
}

export async function generateSignedLeasePDF(lease: Lease): Promise<Blob> {
  // Create a new PDF document
  const pdfDoc = await PDFDocument.create();

  // Embed fonts
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Page setup
  const pageWidth = 595; // A4 width in points
  const pageHeight = 842; // A4 height in points
  const margin = 50;
  const contentWidth = pageWidth - (margin * 2);

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let yPosition = pageHeight - margin;
  const lineHeight = 16;
  const sectionSpacing = 20;
  const paragraphSpacing = 12;

  // Helper function to add new page if needed
  const checkNewPage = (spaceNeeded: number) => {
    if (yPosition - spaceNeeded < margin) {
      currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
      yPosition = pageHeight - margin;
    }
  };

  // Helper function to sanitize text for PDF (remove special unicode characters)
  const sanitizeText = (text: string): string => {
    return text
      .replace(/[\u202F\u00A0]/g, ' ') // Replace narrow no-break space and non-breaking space with regular space
      .replace(/[\u2018\u2019]/g, "'")  // Replace smart quotes with regular quotes
      .replace(/[\u201C\u201D]/g, '"')  // Replace smart double quotes
      .replace(/[\u2013\u2014]/g, '-')  // Replace en-dash and em-dash with regular dash
      .replace(/[^\x20-\x7E]/g, '');    // Remove any other non-ASCII characters
  };

  // Helper function to draw text
  const drawText = (text: string, fontSize: number, bold = false, indent = 0) => {
    currentPage.drawText(sanitizeText(text), {
      x: margin + indent,
      y: yPosition,
      size: fontSize,
      font: bold ? fontBold : font,
      color: rgb(0, 0, 0),
    });
    yPosition -= lineHeight;
  };

  // Helper function to draw wrapped text
  const drawWrappedText = (text: string, fontSize: number, bold = false, indent = 0, maxWidth?: number) => {
    const words = sanitizeText(text).split(' ');
    let line = '';
    const width = maxWidth || (contentWidth - indent);

    for (const word of words) {
      const testLine = `${line}${word} `;
      const textWidth = (bold ? fontBold : font).widthOfTextAtSize(testLine, fontSize);

      if (textWidth > width && line !== '') {
        checkNewPage(lineHeight);
        currentPage.drawText(line.trim(), {
          x: margin + indent,
          y: yPosition,
          size: fontSize,
          font: bold ? fontBold : font,
          color: rgb(0, 0, 0),
        });
        yPosition -= lineHeight;
        line = `${word} `;
      } else {
        line = testLine;
      }
    }

    if (line.trim()) {
      checkNewPage(lineHeight);
      currentPage.drawText(line.trim(), {
        x: margin + indent,
        y: yPosition,
        size: fontSize,
        font: bold ? fontBold : font,
        color: rgb(0, 0, 0),
      });
      yPosition -= lineHeight;
    }
  };

  // Helper to draw checkbox
  const drawCheckbox = (checked: boolean, x: number, y: number) => {
    const size = 8;
    // Draw box
    currentPage.drawRectangle({
      x: x,
      y: y - size,
      width: size,
      height: size,
      borderColor: rgb(0, 0, 0),
      borderWidth: 0.5,
    });
    // Draw check if checked
    if (checked) {
      currentPage.drawText('X', {
        x: x + 1,
        y: y - size + 1,
        size: 7,
        font: fontBold,
        color: rgb(0, 0, 0),
      });
    }
  };

  // Helper function to format date
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Helper function to format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR').format(amount);
  };

  // Calculate lease duration
  const calculateDuration = () => {
    if (!lease.start_date || !lease.end_date) return 'Month-to-Month';
    const start = new Date(lease.start_date);
    const end = new Date(lease.end_date);
    const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    return `${months} month${months !== 1 ? 's' : ''}`;
  };

  // ==================== HEADER ====================
  checkNewPage(100);
  drawText('RENTS NOVA', 20, true);
  yPosition -= 5;
  drawText('MODEL RESIDENTIAL LEASE AGREEMENT (AFRICA - EDITABLE TEMPLATE)', 12, true);
  yPosition -= sectionSpacing;

  // ==================== DISCLAIMER ====================
  checkNewPage(100);
  currentPage.drawRectangle({
    x: margin,
    y: yPosition - 75,
    width: contentWidth,
    height: 80,
    borderColor: rgb(0.9, 0.7, 0.1),
    borderWidth: 1,
    color: rgb(1, 0.98, 0.9),
  });
  yPosition -= 10;
  drawText('Disclaimer:', 9, true, 10);
  yPosition -= 5;
  const disclaimer = 'This document is a general sample lease provided for convenience only and does not constitute legal advice. Property and tenancy laws vary by country and locality. Parties are encouraged to adapt this template and, where necessary, seek professional legal advice.';
  drawWrappedText(disclaimer, 8, false, 10, contentWidth - 20);
  yPosition -= sectionSpacing;

  // ==================== 1. PARTIES ====================
  checkNewPage(200);
  drawText('1. PARTIES', 11, true);
  yPosition -= paragraphSpacing;
  drawWrappedText(`This Lease Agreement is entered into on ${formatDate(lease.start_date)} between:`, 9);
  yPosition -= paragraphSpacing;

  drawText('Landlord:', 9, true);
  drawText('  Property Owner', 9, false, 10);
  drawText(`  Address: ${lease.unit?.property?.name || ''}, ${lease.unit?.property?.city || ''}`, 9, false, 10);
  yPosition -= paragraphSpacing;

  drawText('AND', 9, true);
  yPosition -= paragraphSpacing;

  drawText('Tenant:', 9, true);
  drawText(`  ${lease.tenant?.full_name || 'N/A'}`, 9, false, 10);
  if (lease.tenant?.email) drawText(`  Email: ${lease.tenant.email}`, 9, false, 10);
  yPosition -= sectionSpacing;

  // ==================== 2. PROPERTY ====================
  checkNewPage(150);
  drawText('2. PROPERTY', 11, true);
  yPosition -= paragraphSpacing;
  drawText('The Landlord hereby leases to the Tenant the residential premises located at:', 9);
  yPosition -= 5;
  drawText(`  ${lease.unit?.property?.name || 'N/A'}`, 9, false, 10);
  drawText(`  ${lease.unit?.label || 'Unit'}`, 9, false, 10);
  drawText(`  ${lease.unit?.property?.city || 'City'}`, 9, false, 10);
  yPosition -= sectionSpacing;

  // ==================== 3. USE OF PREMISES ====================
  checkNewPage(100);
  drawText('3. USE OF PREMISES', 11, true);
  yPosition -= paragraphSpacing;
  drawText('The premises shall be used exclusively for residential purposes.', 9);
  drawText('No commercial use, subletting, or assignment is permitted without prior written', 9);
  drawText('consent of the Landlord.', 9);
  yPosition -= sectionSpacing;

  // ==================== 4. LEASE TERM ====================
  checkNewPage(150);
  drawText('4. LEASE TERM', 11, true);
  yPosition -= paragraphSpacing;
  drawText(`This lease shall commence on ${formatDate(lease.start_date)} and end on`, 9);
  drawText(`${lease.end_date ? formatDate(lease.end_date) : 'an ongoing basis (month-to-month)'}, for a total duration of ${calculateDuration()}.`, 9);
  yPosition -= paragraphSpacing;

  drawText('Renewal:', 9, true);
  const isAutomatic = false; // Can be enhanced with lease data
  const isNewContract = true;
  const isNoRenewal = false;
  drawCheckbox(isAutomatic, margin + 10, yPosition + 5);
  drawText('  Automatic upon mutual agreement', 9, false, 25);
  drawCheckbox(isNewContract, margin + 10, yPosition + 5);
  drawText('  Subject to signing a new contract', 9, false, 25);
  drawCheckbox(isNoRenewal, margin + 10, yPosition + 5);
  drawText('  No automatic renewal', 9, false, 25);
  yPosition -= sectionSpacing;

  // ==================== 5. RENT ====================
  checkNewPage(180);
  drawText('5. RENT', 11, true);
  yPosition -= paragraphSpacing;
  drawText(`Monthly Rent: ${formatCurrency(lease.monthly_rent)} XAF`, 9);
  drawText('Payment Frequency: Monthly', 9);
  drawText('Payment Method: Bank Transfer / Mobile Money', 9);
  yPosition -= paragraphSpacing;
  drawText(`Rent is due on or before the ${lease.due_day} of each month.`, 9);
  yPosition -= paragraphSpacing;
  if (lease.late_fee_amount > 0) {
    drawText(`Late Payment Penalty: ${formatCurrency(lease.late_fee_amount)} XAF after ${lease.late_fee_grace_days} day(s)`, 9);
  }
  yPosition -= sectionSpacing;

  // ==================== 6. SECURITY DEPOSIT ====================
  checkNewPage(100);
  drawText('6. SECURITY DEPOSIT / ADVANCE PAYMENT', 11, true);
  yPosition -= paragraphSpacing;
  drawText(`Security Deposit: ${formatCurrency(lease.security_deposit)} XAF`, 9);
  yPosition -= paragraphSpacing;
  drawText('Deposit shall be refundable subject to the condition of the property at lease end.', 9);
  yPosition -= sectionSpacing;

  // ==================== 7. UTILITIES & SERVICES ====================
  checkNewPage(180);
  drawText('7. UTILITIES & SERVICES', 11, true);
  yPosition -= paragraphSpacing;
  drawText('Responsibility for payment:', 9);
  yPosition -= paragraphSpacing;

  // Draw utilities table header
  const tableX = margin + 20;
  const col1Width = 100;
  const col2Width = 80;
  const col3Width = 80;

  drawText('Utility', 8, true, 20);
  currentPage.drawText('Landlord', {
    x: tableX + col1Width,
    y: yPosition + lineHeight,
    size: 8,
    font: fontBold,
    color: rgb(0, 0, 0),
  });
  currentPage.drawText('Tenant', {
    x: tableX + col1Width + col2Width,
    y: yPosition + lineHeight,
    size: 8,
    font: fontBold,
    color: rgb(0, 0, 0),
  });
  yPosition -= lineHeight;

  const utilities = [
    { name: 'Electricity', landlord: !lease.utilities_included?.electricity, tenant: lease.utilities_included?.electricity },
    { name: 'Water', landlord: !lease.utilities_included?.water, tenant: lease.utilities_included?.water },
    { name: 'Gas', landlord: !lease.utilities_included?.gas, tenant: lease.utilities_included?.gas },
    { name: 'Internet', landlord: !lease.utilities_included?.internet, tenant: lease.utilities_included?.internet },
    { name: 'Waste', landlord: true, tenant: false },
  ];

  for (const util of utilities) {
    checkNewPage(lineHeight + 5);
    currentPage.drawText(util.name, {
      x: tableX,
      y: yPosition,
      size: 8,
      font: font,
      color: rgb(0, 0, 0),
    });
    drawCheckbox(util.landlord || false, tableX + col1Width + 30, yPosition);
    drawCheckbox(util.tenant || false, tableX + col1Width + col2Width + 30, yPosition);
    yPosition -= lineHeight;
  }
  yPosition -= sectionSpacing;

  // ==================== 8. MAINTENANCE & REPAIRS ====================
  checkNewPage(100);
  drawText('8. MAINTENANCE & REPAIRS', 11, true);
  yPosition -= paragraphSpacing;
  drawText('The Tenant shall keep the premises clean and in good condition.', 9);
  drawText('The Landlord is responsible for structural repairs unless damage is caused by', 9);
  drawText('misuse or negligence by the Tenant.', 9);
  yPosition -= sectionSpacing;

  // ==================== 9. INSPECTION & ACCESS ====================
  checkNewPage(80);
  drawText('9. INSPECTION & ACCESS', 11, true);
  yPosition -= paragraphSpacing;
  drawText(`The Landlord may inspect the premises with at least 24 hours' notice, except in emergencies.`, 9);
  yPosition -= sectionSpacing;

  // ==================== 10. ALTERATIONS ====================
  checkNewPage(80);
  drawText('10. ALTERATIONS', 11, true);
  yPosition -= paragraphSpacing;
  drawText('No structural modification or permanent alteration shall be made without written', 9);
  drawText('approval from the Landlord.', 9);
  yPosition -= sectionSpacing;

  // ==================== 11. PARKING ====================
  checkNewPage(150);
  drawText('11. PARKING', 11, true);
  yPosition -= paragraphSpacing;
  if (lease.parking_spaces > 0) {
    drawText(`Number of parking spaces allocated: ${lease.parking_spaces}`, 9);
    drawText('Location: On-site', 9);
    yPosition -= paragraphSpacing;
    drawText('The parking area is provided for convenience only and may be:', 9);
    drawCheckbox(false, margin + 10, yPosition + 5);
    drawText('  Secured', 9, false, 25);
    drawCheckbox(true, margin + 10, yPosition + 5);
    drawText('  Unsecured', 9, false, 25);
    drawCheckbox(false, margin + 10, yPosition + 5);
    drawText('  Shared', 9, false, 25);
    yPosition -= paragraphSpacing;
    drawWrappedText('The Landlord shall not be liable for loss, theft, or damage to vehicles or property left in the parking area.', 8);
  } else {
    drawText('No parking space allocated with this lease.', 9);
  }
  yPosition -= sectionSpacing;

  // ==================== 12. TERMINATION ====================
  checkNewPage(100);
  drawText('12. TERMINATION', 11, true);
  yPosition -= paragraphSpacing;
  drawText('Early termination by Tenant requires 1 month(s) written notice.', 9);
  drawText('Early termination by Landlord requires 1 month(s) written notice, except in cases', 9);
  drawText('of serious breach.', 9);
  yPosition -= sectionSpacing;

  // ==================== 13. DEFAULT ====================
  checkNewPage(80);
  drawText('13. DEFAULT', 11, true);
  yPosition -= paragraphSpacing;
  drawText('Failure to pay rent or comply with this agreement may result in termination in', 9);
  drawText('accordance with applicable local laws.', 9);
  yPosition -= sectionSpacing;

  // ==================== 14. FORCE MAJEURE ====================
  checkNewPage(80);
  drawText('14. FORCE MAJEURE', 11, true);
  yPosition -= paragraphSpacing;
  drawText('Neither party shall be liable for failure to perform due to events beyond reasonable', 9);
  drawText('control (natural disasters, civil unrest, government actions, etc.).', 9);
  yPosition -= sectionSpacing;

  // ==================== 15. DISPUTE RESOLUTION ====================
  checkNewPage(100);
  drawText('15. DISPUTE RESOLUTION', 11, true);
  yPosition -= paragraphSpacing;
  drawText('Disputes shall be resolved by:', 9);
  drawCheckbox(false, margin + 10, yPosition + 5);
  drawText('  Amicable settlement', 9, false, 25);
  drawCheckbox(true, margin + 10, yPosition + 5);
  drawText('  Mediation', 9, false, 25);
  drawCheckbox(false, margin + 10, yPosition + 5);
  drawText('  Arbitration', 9, false, 25);
  drawCheckbox(false, margin + 10, yPosition + 5);
  drawText(`  Courts of ${lease.unit?.property?.city || 'the jurisdiction'}`, 9, false, 25);
  yPosition -= sectionSpacing;

  // ==================== 16. GOVERNING LAW ====================
  checkNewPage(80);
  drawText('16. GOVERNING LAW', 11, true);
  yPosition -= paragraphSpacing;
  drawText('This Agreement shall be governed by the laws of Cameroon.', 9);
  yPosition -= sectionSpacing;

  // ==================== 17. SIGNATURES ====================
  checkNewPage(300);
  drawText('17. SIGNATURES', 11, true);
  yPosition -= paragraphSpacing;
  drawText(`Executed in two original copies on ${formatDate(lease.created_at)}.`, 9);
  yPosition -= sectionSpacing;

  // Draw horizontal line
  currentPage.drawLine({
    start: { x: margin, y: yPosition },
    end: { x: pageWidth - margin, y: yPosition },
    thickness: 1,
    color: rgb(0, 0, 0),
  });
  yPosition -= sectionSpacing;

  // LANDLORD SIGNATURE
  drawText('LANDLORD', 10, true);
  yPosition -= paragraphSpacing;

  if (lease.landlord_signature_data) {
    try {
      let imageData = lease.landlord_signature_data;
      if (imageData.includes('base64,')) {
        imageData = imageData.split('base64,')[1];
      }

      const landlordSigImage = await pdfDoc.embedPng(imageData);
      const sigDims = landlordSigImage.scale(0.25);

      checkNewPage(sigDims.height + 60);
      currentPage.drawImage(landlordSigImage, {
        x: margin,
        y: yPosition - sigDims.height,
        width: sigDims.width,
        height: sigDims.height,
      });
      yPosition -= sigDims.height + 10;
    } catch (error) {
      console.error('Error embedding landlord signature:', error);
      drawText('[Signature on file]', 9);
    }
  } else {
    drawText('Signature: _____________________', 9);
    yPosition -= 5;
  }

  drawText('Name: Property Owner', 9);
  drawText(`Date: ${lease.landlord_signed_at ? formatDate(lease.landlord_signed_at) : '_____________'}`, 9);
  yPosition -= sectionSpacing + 10;

  // TENANT SIGNATURE
  checkNewPage(150);
  drawText('TENANT', 10, true);
  yPosition -= paragraphSpacing;

  if (lease.tenant_signature_data) {
    try {
      let imageData = lease.tenant_signature_data;
      if (imageData.includes('base64,')) {
        imageData = imageData.split('base64,')[1];
      }

      const tenantSigImage = await pdfDoc.embedPng(imageData);
      const sigDims = tenantSigImage.scale(0.25);

      checkNewPage(sigDims.height + 60);
      currentPage.drawImage(tenantSigImage, {
        x: margin,
        y: yPosition - sigDims.height,
        width: sigDims.width,
        height: sigDims.height,
      });
      yPosition -= sigDims.height + 10;
    } catch (error) {
      console.error('Error embedding tenant signature:', error);
      drawText('[Signature on file]', 9);
    }
  } else {
    drawText('Signature: _____________________', 9);
    yPosition -= 5;
  }

  drawText(`Name: ${lease.tenant?.full_name || 'N/A'}`, 9);
  drawText(`Date: ${lease.tenant_signed_at ? formatDate(lease.tenant_signed_at) : '_____________'}`, 9);
  yPosition -= sectionSpacing;

  // ==================== FOOTER ====================
  checkNewPage(80);
  yPosition -= 20;
  currentPage.drawLine({
    start: { x: margin, y: yPosition },
    end: { x: pageWidth - margin, y: yPosition },
    thickness: 1,
    color: rgb(0.7, 0.7, 0.7),
  });
  yPosition -= 15;
  currentPage.drawText('This document was generated by RENTS NOVA Property Management Platform', {
    x: margin,
    y: yPosition,
    size: 8,
    font: font,
    color: rgb(0.5, 0.5, 0.5),
  });
  yPosition -= 12;
  currentPage.drawText(`Generated on: ${formatDate(new Date().toISOString())}`, {
    x: margin,
    y: yPosition,
    size: 8,
    font: font,
    color: rgb(0.5, 0.5, 0.5),
  });

  // Save the PDF
  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

export async function downloadSignedLease(lease: Lease) {
  console.log('Starting signed lease download...', {
    leaseId: lease.id,
    hasTenantSignature: !!lease.tenant_signature_data,
    hasLandlordSignature: !!lease.landlord_signature_data,
    hasUploadedDocument: !!lease.lease_document_url,
  });

  try {
    // If there's an uploaded PDF, add signatures to it
    // Otherwise, generate a new PDF (old workflow)
    const pdfBlob = lease.lease_document_url
      ? await downloadSignedUploadedPDF(lease)
      : await generateSignedLeasePDF(lease);
    console.log('PDF generated successfully, size:', pdfBlob.size);

    // Create download link
    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = url;
    const propertyName = (lease.unit?.property?.name || 'Property').replace(/[^a-zA-Z0-9]/g, '_');
    const unitLabel = (lease.unit?.label || 'Unit').replace(/[^a-zA-Z0-9]/g, '_');
    link.download = `Lease_${propertyName}_${unitLabel}_Signed.pdf`;
    document.body.appendChild(link);
    link.click();

    // Cleanup
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 100);

    console.log('Download initiated successfully');
    return true;
  } catch (error) {
    console.error('Error generating signed lease PDF:', error);
    if (error instanceof Error) {
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
    }
    throw error;
  }
}

export async function generateStandardLeasePDF(data: LeaseTemplateData): Promise<void> {
  // This function is no longer used since we merged the template into create lease
  // Keeping it for backward compatibility but it can be removed later
  console.warn('generateStandardLeasePDF is deprecated. Use generateSignedLeasePDF instead.');
}

// ==================== PAYMENT RECEIPT PDF ====================

import type { Payment } from './payments.service';

export async function generatePaymentReceiptPDF(payment: Payment): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // A5 size for receipt (smaller than A4)
  const pageWidth = 420;
  const pageHeight = 595;
  const margin = 40;

  const page = pdfDoc.addPage([pageWidth, pageHeight]);
  let yPosition = pageHeight - margin;
  const lineHeight = 18;

  // Helper to sanitize text
  const sanitizeText = (text: string): string => {
    return text
      .replace(/[\u202F\u00A0]/g, ' ')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/[^\x20-\x7E]/g, '');
  };

  // Helper to format date
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Helper to format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR').format(amount);
  };

  // Generate receipt number
  const receiptNumber = `RN-${new Date().getFullYear()}-${payment.id.slice(0, 8).toUpperCase()}`;

  // ==================== HEADER ====================
  // Logo/Title
  page.drawText('RENTS NOVA', {
    x: margin,
    y: yPosition,
    size: 24,
    font: fontBold,
    color: rgb(0.2, 0.4, 0.6),
  });
  yPosition -= 25;

  page.drawText('PAYMENT RECEIPT', {
    x: margin,
    y: yPosition,
    size: 14,
    font: fontBold,
    color: rgb(0, 0, 0),
  });
  yPosition -= 30;

  // Receipt number and date
  page.drawText(`Receipt No: ${receiptNumber}`, {
    x: margin,
    y: yPosition,
    size: 10,
    font: font,
    color: rgb(0.3, 0.3, 0.3),
  });
  yPosition -= 15;

  page.drawText(`Date: ${formatDate(payment.paid_at || new Date().toISOString())}`, {
    x: margin,
    y: yPosition,
    size: 10,
    font: font,
    color: rgb(0.3, 0.3, 0.3),
  });
  yPosition -= 25;

  // Divider line
  page.drawLine({
    start: { x: margin, y: yPosition },
    end: { x: pageWidth - margin, y: yPosition },
    thickness: 1,
    color: rgb(0.8, 0.8, 0.8),
  });
  yPosition -= 20;

  // ==================== TENANT INFO ====================
  page.drawText('RECEIVED FROM:', {
    x: margin,
    y: yPosition,
    size: 9,
    font: fontBold,
    color: rgb(0.5, 0.5, 0.5),
  });
  yPosition -= lineHeight;

  page.drawText(sanitizeText(payment.tenant?.full_name || 'Tenant'), {
    x: margin,
    y: yPosition,
    size: 11,
    font: fontBold,
    color: rgb(0, 0, 0),
  });
  yPosition -= 15;

  if (payment.tenant?.email) {
    page.drawText(sanitizeText(payment.tenant.email), {
      x: margin,
      y: yPosition,
      size: 9,
      font: font,
      color: rgb(0.4, 0.4, 0.4),
    });
    yPosition -= 25;
  }

  // ==================== PROPERTY INFO ====================
  page.drawText('PROPERTY:', {
    x: margin,
    y: yPosition,
    size: 9,
    font: fontBold,
    color: rgb(0.5, 0.5, 0.5),
  });
  yPosition -= lineHeight;

  if (payment.unit) {
    page.drawText(sanitizeText(payment.unit.label || 'Unit'), {
      x: margin,
      y: yPosition,
      size: 11,
      font: fontBold,
      color: rgb(0, 0, 0),
    });
    yPosition -= 15;

    if (payment.unit.property) {
      page.drawText(sanitizeText(`${payment.unit.property.name}, ${payment.unit.property.city}`), {
        x: margin,
        y: yPosition,
        size: 9,
        font: font,
        color: rgb(0.4, 0.4, 0.4),
      });
      yPosition -= 25;
    }
  }

  // Divider
  page.drawLine({
    start: { x: margin, y: yPosition },
    end: { x: pageWidth - margin, y: yPosition },
    thickness: 1,
    color: rgb(0.8, 0.8, 0.8),
  });
  yPosition -= 20;

  // ==================== PAYMENT DETAILS ====================
  page.drawText('PAYMENT DETAILS', {
    x: margin,
    y: yPosition,
    size: 10,
    font: fontBold,
    color: rgb(0, 0, 0),
  });
  yPosition -= 20;

  // Description
  const paymentDescription = payment.period_label ||
    (payment.payment_type === 'rent' ? 'Monthly Rent' :
     payment.payment_type === 'deposit' ? 'Security Deposit' :
     payment.payment_type.charAt(0).toUpperCase() + payment.payment_type.slice(1));

  page.drawText('Description:', {
    x: margin,
    y: yPosition,
    size: 9,
    font: font,
    color: rgb(0.5, 0.5, 0.5),
  });
  page.drawText(sanitizeText(paymentDescription), {
    x: margin + 100,
    y: yPosition,
    size: 10,
    font: font,
    color: rgb(0, 0, 0),
  });
  yPosition -= lineHeight;

  // Due Date
  page.drawText('Due Date:', {
    x: margin,
    y: yPosition,
    size: 9,
    font: font,
    color: rgb(0.5, 0.5, 0.5),
  });
  page.drawText(formatDate(payment.due_date), {
    x: margin + 100,
    y: yPosition,
    size: 10,
    font: font,
    color: rgb(0, 0, 0),
  });
  yPosition -= lineHeight;

  // Payment Method
  if (payment.payment_method) {
    page.drawText('Method:', {
      x: margin,
      y: yPosition,
      size: 9,
      font: font,
      color: rgb(0.5, 0.5, 0.5),
    });
    const methodLabel = payment.payment_method === 'mobile_money' ? 'Mobile Money' :
                       payment.payment_method === 'bank_transfer' ? 'Bank Transfer' :
                       payment.payment_method === 'cash' ? 'Cash' :
                       payment.payment_method.charAt(0).toUpperCase() + payment.payment_method.slice(1);
    page.drawText(methodLabel, {
      x: margin + 100,
      y: yPosition,
      size: 10,
      font: font,
      color: rgb(0, 0, 0),
    });
    yPosition -= lineHeight;
  }

  // Reference Number
  if (payment.reference_number) {
    page.drawText('Reference:', {
      x: margin,
      y: yPosition,
      size: 9,
      font: font,
      color: rgb(0.5, 0.5, 0.5),
    });
    page.drawText(sanitizeText(payment.reference_number), {
      x: margin + 100,
      y: yPosition,
      size: 10,
      font: font,
      color: rgb(0, 0, 0),
    });
    yPosition -= lineHeight;
  }

  yPosition -= 10;

  // ==================== AMOUNT BOX ====================
  const boxHeight = 60;
  const boxY = yPosition - boxHeight;

  // Draw amount box background
  page.drawRectangle({
    x: margin,
    y: boxY,
    width: pageWidth - (margin * 2),
    height: boxHeight,
    color: rgb(0.95, 0.97, 0.95),
    borderColor: rgb(0.2, 0.6, 0.3),
    borderWidth: 1,
  });

  // Amount label
  page.drawText('AMOUNT PAID', {
    x: margin + 15,
    y: boxY + boxHeight - 20,
    size: 9,
    font: font,
    color: rgb(0.4, 0.4, 0.4),
  });

  // Amount value
  page.drawText(`${formatCurrency(payment.paid_amount)} ${payment.currency}`, {
    x: margin + 15,
    y: boxY + 15,
    size: 22,
    font: fontBold,
    color: rgb(0.2, 0.6, 0.3),
  });

  yPosition = boxY - 20;

  // ==================== STATUS ====================
  const isPaid = payment.status === 'paid';
  const statusColor = isPaid ? rgb(0.2, 0.6, 0.3) : rgb(0.8, 0.5, 0.1);
  const statusText = isPaid ? 'PAID IN FULL' : 'PARTIAL PAYMENT';

  page.drawText(statusText, {
    x: margin,
    y: yPosition,
    size: 12,
    font: fontBold,
    color: statusColor,
  });
  yPosition -= 30;

  // Divider
  page.drawLine({
    start: { x: margin, y: yPosition },
    end: { x: pageWidth - margin, y: yPosition },
    thickness: 1,
    color: rgb(0.8, 0.8, 0.8),
  });
  yPosition -= 20;

  // ==================== NOTES ====================
  if (payment.notes) {
    page.drawText('Notes:', {
      x: margin,
      y: yPosition,
      size: 9,
      font: fontBold,
      color: rgb(0.5, 0.5, 0.5),
    });
    yPosition -= 15;

    page.drawText(sanitizeText(payment.notes.substring(0, 100)), {
      x: margin,
      y: yPosition,
      size: 9,
      font: font,
      color: rgb(0.3, 0.3, 0.3),
    });
    yPosition -= 25;
  }

  // ==================== FOOTER ====================
  yPosition = margin + 40;

  page.drawLine({
    start: { x: margin, y: yPosition },
    end: { x: pageWidth - margin, y: yPosition },
    thickness: 0.5,
    color: rgb(0.8, 0.8, 0.8),
  });
  yPosition -= 15;

  page.drawText('This receipt confirms payment received.', {
    x: margin,
    y: yPosition,
    size: 8,
    font: font,
    color: rgb(0.5, 0.5, 0.5),
  });
  yPosition -= 12;

  page.drawText('Generated by RentsNova Property Management Platform', {
    x: margin,
    y: yPosition,
    size: 8,
    font: font,
    color: rgb(0.5, 0.5, 0.5),
  });

  // Save and return
  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

export async function downloadPaymentReceipt(payment: Payment): Promise<boolean> {
  try {
    const pdfBlob = await generatePaymentReceiptPDF(payment);

    // Create download link
    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = url;

    const periodLabel = (payment.period_label || 'Payment').replace(/[^a-zA-Z0-9]/g, '_');
    link.download = `Receipt_${periodLabel}_${payment.id.slice(0, 8)}.pdf`;

    document.body.appendChild(link);
    link.click();

    // Cleanup
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 100);

    return true;
  } catch (error) {
    console.error('Error generating payment receipt:', error);
    throw error;
  }
}
