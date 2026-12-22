import { jsPDF } from 'jspdf';
import type { Project } from './model';
import { checklist } from './brief';
import { currentDraft, report } from './report';

async function font(weight: 'Regular' | 'Bold') {
  const response = await fetch(`/Roboto-${weight}.ttf`);
  if (!response.ok) throw new Error('Unable to load PDF fonts.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192)
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}

export async function downloadReport(project: Project) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true, putOnlyUsedFonts: true });
  const fonts = await Promise.all([font('Regular'), font('Bold')]);
  fonts.forEach((binary, i) => {
    const filename = `Roboto-${i}.ttf`;
    pdf.addFileToVFS(filename, binary);
    pdf.addFont(filename, 'Roboto', i ? 'bold' : 'normal');
  });
  const { overview, items, open, resolved, score } = report(project);
  const questions = currentDraft(project).questions.filter((q) => q.prompt.trim());
  const title = `${project.name} — Brief readiness`;
  pdf.setProperties({ title, creator: 'BriefReady' });
  const ink = '#1b322a',
    gray = '#525948',
    accent = '#1c392f',
    muted = '#d9d2c1';
  const width = pdf.internal.pageSize.width;
  const left = 42,
    right = width - left,
    bottom = 779;
  let y = 0;
  const style = (size: number, bold = false, color = ink) =>
    pdf
      .setFont('Roboto', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color);
  function line() {
    pdf.setDrawColor(muted).setLineWidth(0.7).line(left, y, right, y);
  }
  function header() {
    style(15, true, accent).text('BriefReady', left, 43);
    style(9, true, gray).text('BRIEF READINESS REPORT', right, 42, { align: 'right' });
    y = 58;
    line();
    y += 26;
  }
  function space(height: number) {
    if (y + height > bottom) {
      pdf.addPage();
      header();
    }
  }
  const devanagari = /[\u0900-\u097f]/;
  // jsPDF does not shape complex scripts. Let the browser shape only the affected
  // lines, keeping ordinary Roboto text selectable in the very same report.
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontName = 'Arial, "Noto Sans Devanagari", sans-serif';
  if (devanagari.test(JSON.stringify(project)))
    await document.fonts.load('14px "Noto Sans Devanagari"');
  function split(value: string, max: number, size: number, bold = false): string[] {
    if (!devanagari.test(value)) return style(size, bold).splitTextToSize(value, max);
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${fontName}`;
    const graphemes = new Intl.Segmenter('hi', { granularity: 'grapheme' });
    return value.split('\n').flatMap((paragraph) => {
      const lines: string[] = [];
      let current = '';
      for (const word of paragraph.split(/(\s+)/)) {
        if (ctx.measureText(current + word).width <= max - 4) {
          current += word;
          continue;
        }
        if (current.trim()) lines.push(current.trimEnd());
        current = '';
        for (const { segment } of graphemes.segment(word.trim())) {
          if (ctx.measureText(current + segment).width > max - 4) {
            lines.push(current);
            current = '';
          }
          current += segment;
        }
      }
      return [...lines, current];
    });
  }
  function draw(value: string, x: number, size: number, bold: boolean, color: string, max: number) {
    if (!devanagari.test(value)) {
      style(size, bold, color).text(value, x, y);
      return;
    }
    canvas.width = Math.ceil(max * 3);
    canvas.height = Math.ceil(size * 5);
    ctx.scale(3, 3);
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${fontName}`;
    ctx.fillStyle = color;
    ctx.fillText(value, 1, size * 1.1, max - 2);
    pdf.addImage(canvas, 'PNG', x, y - size * 1.1, canvas.width / 3, canvas.height / 3);
  }
  function wrapped(
    value: string,
    size: number,
    bold: boolean,
    color: string,
    step: number,
    x = left,
    max = right - x,
  ) {
    const lines = split(value, max, size, bold);
    for (const text of lines) {
      space(step);
      draw(text, x, size, bold, color, max);
      y += step;
    }
  }
  function section(name: string) {
    space(52);
    y += 10;
    style(13, true).text(name, left, y);
    y += 12;
    line();
    y += 18;
  }
  header();
  y += 6;
  wrapped(project.name, 22, true, ink, 27);
  wrapped(`${project.summary ? 'Edited summary: ' : ''}${overview}`, 11, false, gray, 16);
  y += 4;
  space(82);
  pdf.setFillColor('#e9ecdc').roundedRect(left, y, right - left, 65, 8, 8, 'F');
  style(26, true, accent).text(`${score}%`, left + 15, y + 31);
  style(10, true, accent).text('READINESS', left + 15, y + 49);
  style(12, true).text(
    `${resolved.length} of ${items.length} decisions resolved`,
    left + 120,
    y + 26,
  );
  const unclear = open.filter((f) => f.current === 'Unclear').length;
  style(10, false, gray).text(
    `${unclear} unclear  /  ${open.length - unclear} missing  /  ${open.length ? 'Clarify before quoting' : 'Ready for final review'}`,
    left + 120,
    y + 45,
  );
  y += 86;
  section('Requirements and evidence');
  for (const item of items) {
    const label = split(item.label, 125, 10, true);
    const excerpt = item.excerpts?.join('” … “') || item.quote;
    const evidence = !item.resolved
      ? `To be confirmed${excerpt ? ` · “${excerpt}”` : ''}`
      : item.decision
        ? `Manually confirmed: ${item.decision}`
        : `“${excerpt}”`;
    const lines = split(evidence, right - left - 235, 10);
    const rows = Math.max(label.length, lines.length);
    space(Math.min(680, rows * 14 + 12));
    const status = item.resolved ? (item.decision ? 'Reviewed' : 'Confirmed') : item.current;
    const color = item.resolved ? '#008161' : item.current === 'Unclear' ? '#a15807' : '#be3747';
    style(10, true, color).text(status, right, y, { align: 'right' });
    for (let i = 0; i < rows; i++) {
      space(14);
      if (label[i]) draw(label[i], left, 10, true, ink, 125);
      if (lines[i]) draw(lines[i], left + 139, 10, false, gray, right - left - 235);
      y += 14;
    }
    y += 1;
    line();
    y += 13;
  }
  const tasks = checklist(project);
  section(`Deliverables · ${tasks.filter((t) => t.done).length} of ${tasks.length} complete`);
  if (!tasks.length) wrapped('To be confirmed', 10, false, gray, 15);
  for (const task of tasks)
    wrapped(
      `[${task.done ? 'x' : ' '}] ${task.text}${task.manual ? ' (manual)' : ''}`,
      11,
      false,
      ink,
      17,
    );
  y += 6;
  if (questions.length) {
    section('Suggested follow-up questions');
    questions.forEach((q, i) => {
      space(34);
      wrapped(
        `${i + 1}. ${q.prompt} (${q.priority || 'Medium'} priority${q.required ? '' : ', optional'})`,
        10.5,
        true,
        ink,
        15,
      );
      if (q.choices.length)
        wrapped(q.choices.filter(Boolean).join('   /   '), 9.5, false, gray, 13, left + 14);
      y += 6;
    });
  }
  const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date());
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    y = 798;
    line();
    style(9, false, gray).text(
      `${date}   /   Readiness is a review aid, not client approval.`,
      left,
      817,
    );
    pdf.text(`${i} / ${pages}`, right, 817, { align: 'right' });
  }
  pdf.save(
    `${project.name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'Project'} - Brief readiness.pdf`,
  );
}
