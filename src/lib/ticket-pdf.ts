import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { MyTicketItem } from '@/generated/api';
import { ticketLabel } from '@/lib/sector-label';

function fmtDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

async function renderTicketPage(doc: jsPDF, ticket: MyTicketItem): Promise<void> {
  const qrDataUrl = await QRCode.toDataURL(ticket.qrToken, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 600,
  });

  const { event } = ticket;
  const left = 20;
  const width = 170;

  // Papel branco, letra preta e uma faixa limão no topo.
  doc.setFillColor(209, 255, 77);
  doc.rect(0, 0, 210, 22, 'F');
  doc.setTextColor(0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('easy ticket', left, 14);

  // O QR vem primeiro e grande, igual à tela do ingresso.
  doc.addImage(qrDataUrl, 'PNG', left - 3, 30, 90, 90);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Código', 118, 40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(ticket.shortCode, 118, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(
    doc.splitTextToSize('Apresente este QR Code na portaria. Não precisa imprimir.', 72),
    118,
    60,
  );

  doc.setDrawColor(0);
  doc.setLineWidth(0.4);
  doc.setLineDashPattern([2, 2], 0);
  doc.line(left, 128, left + width, 128);
  doc.setLineDashPattern([], 0);

  let y = 142;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  const title: string[] = doc.splitTextToSize(event.title, width);
  doc.text(title, left, y);
  y += title.length * 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  const artist: string[] = doc.splitTextToSize(event.artist, width);
  doc.text(artist, left, y);
  y += artist.length * 6 + 8;

  const rows: [string, string][] = [
    ['Nome', ticket.holderName ?? ''],
    ['Data', fmtDateTime(event.startsAt)],
    ['Abertura', fmtDateTime(event.doorsAt)],
    ['Local', `${event.venueName}, ${event.venueCity}/${event.venueState}`],
    ['Ingresso', ticketLabel(ticket.batchName, ticket.sector.name)],
  ];
  doc.setFontSize(13);
  for (const [label, value] of rows) {
    if (!value) continue;
    doc.setFont('helvetica', 'normal');
    doc.text(label, left, y);
    doc.setFont('helvetica', 'bold');
    const lines: string[] = doc.splitTextToSize(value, width - 32);
    doc.text(lines, left + 32, y);
    y += lines.length * 6 + 4;
  }
}

export async function downloadTicketPdf(ticket: MyTicketItem): Promise<void> {
  const doc = new jsPDF();
  await renderTicketPage(doc, ticket);
  doc.save(`ingresso-${ticket.shortCode}.pdf`);
}

export async function downloadOrderTicketsPdf(
  tickets: MyTicketItem[],
): Promise<void> {
  if (!tickets.length) return;
  const doc = new jsPDF();
  for (let i = 0; i < tickets.length; i++) {
    if (i > 0) doc.addPage();
    await renderTicketPage(doc, tickets[i]);
  }
  doc.save(`ingressos-${tickets[0].orderId.slice(-8)}.pdf`);
}
