import { jsPDF } from 'jspdf';

const SPRITE_URL = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

// Dimensões em mm (padrão carta Pokémon: 63 x 88 mm)
const CARD_W = 63;
const CARD_H = 88;
const PAGE_W = 210; // A4
const PAGE_H = 297;
const MARGIN_X = (PAGE_W - CARD_W * 3) / 2; // 3 colunas centralizadas
const MARGIN_Y = (PAGE_H - CARD_H * 3) / 2; // 3 linhas centralizadas
const GAP = 0; // sem gap extra, já centralizado

const pad = (n) => String(n).padStart(3, '0');

async function loadImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Falha ao baixar sprite ${url}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function drawCard(doc, pokemon, x, y, imgData) {
  // Fundo da carta
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(20, 20, 24);
  doc.setLineWidth(0.6);
  doc.roundedRect(x, y, CARD_W, CARD_H, 3, 3, 'FD');

  // Faixa superior (cabeçalho) com número da Pokédex
  doc.setFillColor(16, 16, 20);
  doc.roundedRect(x, y, CARD_W, 12, 3, 3, 'F');
  doc.setFillColor(16, 16, 20);
  doc.rect(x, y + 9, CARD_W, 3, 'F'); // corrige cantos inferiores da faixa

  doc.setTextColor(182, 242, 120); // verde lime
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('POKÉDEX', x + 3, y + 5);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.text(`#${pad(pokemon.id)}`, x + CARD_W - 3, y + 5, { align: 'right' });

  // Sprite no meio
  if (imgData) {
    const imgSize = 44;
    const imgX = x + (CARD_W - imgSize) / 2;
    const imgY = y + 16;
    doc.addImage(imgData, 'PNG', imgX, imgY, imgSize, imgSize);
  }

  // Nome embaixo
  doc.setTextColor(16, 16, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const name = pokemon.name.length > 16 ? pokemon.name.slice(0, 15) + '…' : pokemon.name;
  doc.text(name, x + CARD_W / 2, y + CARD_H - 12, { align: 'center' });

  // Linha decorativa
  doc.setDrawColor(182, 242, 120);
  doc.setLineWidth(0.8);
  doc.line(x + 8, y + CARD_H - 8, x + CARD_W - 8, y + CARD_H - 8);
}

export async function exportMissingToPDF(missingPokemon) {
  try {
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

    // Pré-carrega todos os sprites em paralelo (com limite para não sobrecarregar)
    const concurrency = 8;
    const images = new Map();
    for (let i = 0; i < missingPokemon.length; i += concurrency) {
      const batch = missingPokemon.slice(i, i + concurrency);
      await Promise.all(
        batch.map(async (p) => {
          try {
            const data = await loadImage(SPRITE_URL(p.id));
            images.set(p.id, data);
          } catch (e) {
            console.warn(`Sprite falhou para #${p.id}`, e);
            images.set(p.id, null);
          }
        })
      );
    }

    let index = 0;
    let pageStarted = false;

    for (const pokemon of missingPokemon) {
      const slot = index % 9;
      const col = slot % 3;
      const row = Math.floor(slot / 3);

      if (slot === 0 && index > 0) {
        doc.addPage();
      }

      const x = MARGIN_X + col * CARD_W;
      const y = MARGIN_Y + row * CARD_H;

      await drawCard(doc, pokemon, x, y, images.get(pokemon.id));
      index++;
      pageStarted = true;
    }

    if (!pageStarted) {
      doc.setFontSize(14);
      doc.text('Nenhum Pokémon faltante para exportar.', 20, 30);
    }

    doc.save('pokemons_faltantes_cartas.pdf');
  } catch (error) {
    console.error('Erro ao gerar PDF:', error);
    alert('Ocorreu um erro ao gerar o PDF das cartas.');
  }
}