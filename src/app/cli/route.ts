import { NextResponse } from "next/server";
import { decode as decodeJpeg } from "jpeg-js";
import UPNG from "upng-js";

// Catppuccin Mocha palette (ANSI approximations)
const COLORS = {
  text: "\u001b[38;2;205;214;244m", // text
  subtext0: "\u001b[38;2;186;194;222m",
  subtext1: "\u001b[38;2;166;173;200m",
  base: "\u001b[48;2;30;30;46m", // background
  mauve: "\u001b[38;2;203;166;247m",
  reset: "\u001b[0m",
  bold: "\u001b[1m",
  dim: "\u001b[2m",
  underline: "\u001b[4m",
};

function padAround(content: string): string {
  // Add minimal padding to simulate page margin in terminal
  const pad = "  ";
  return content
    .split("\n")
    .map((line) => pad + line)
    .join("\n");
}

interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array; // RGBA, 4 bytes per pixel
}

// Pure-JS decoding (no native modules), so this runs on Cloudflare Workers.
function decodeImage(bytes: ArrayBuffer): RgbaImage | null {
  const head = new Uint8Array(bytes, 0, 4);
  const isPng =
    head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const isJpeg = head[0] === 0xff && head[1] === 0xd8;

  if (isPng) {
    const png = UPNG.decode(bytes);
    const [frame] = UPNG.toRGBA8(png);
    return { width: png.width, height: png.height, data: new Uint8Array(frame) };
  }
  if (isJpeg) {
    const jpeg = decodeJpeg(new Uint8Array(bytes), {
      useTArray: true,
      formatAsRGBA: true,
    });
    return { width: jpeg.width, height: jpeg.height, data: jpeg.data };
  }
  return null;
}

// Area-average downscale; returns the image unchanged if it's already small.
function resize(img: RgbaImage, width: number, height: number): RgbaImage {
  if (img.width === width && img.height === height) return img;

  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor((y * img.height) / height);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * img.height) / height));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor((x * img.width) / width);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * img.width) / width));
      const sum = [0, 0, 0, 0];
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const i = (sy * img.width + sx) * 4;
          for (let c = 0; c < 4; c++) sum[c] += img.data[i + c];
        }
      }
      const count = (y1 - y0) * (x1 - x0);
      const o = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = Math.round(sum[c] / count);
    }
  }
  return { width, height, data: out };
}

async function renderAvatarAnsi(width: number): Promise<string> {
  try {
    // GitHub resizes avatars server-side via the `s` parameter
    const avatarUrl = `https://avatars.githubusercontent.com/u/24666922?s=${width}&u=2f9bdbf04ee806afa8a7153a1924696024e4c87c&v=4`;
    const resp = await fetch(avatarUrl);
    if (!resp.ok) return "";

    const base = { r: 30, g: 30, b: 46 };
    const decoded = decodeImage(await resp.arrayBuffer());
    if (!decoded || !decoded.width || !decoded.height) return "";

    const targetWidth = Math.max(8, Math.min(width, decoded.width));
    const targetPixelHeight = Math.max(
      8,
      Math.round((decoded.height / decoded.width) * targetWidth)
    );
    const { data, width: w, height: h } = resize(
      decoded,
      targetWidth,
      targetPixelHeight
    );
    const lines: string[] = [];
    for (let y = 0; y < h; y += 2) {
      let row = "";
      for (let x = 0; x < w; x++) {
        const idxTop = (y * w + x) * 4;
        const rt = data[idxTop + 0] || 0;
        const gt = data[idxTop + 1] || 0;
        const bt = data[idxTop + 2] || 0;
        const at = data[idxTop + 3] || 255;

        const yb = Math.min(h - 1, y + 1);
        const idxBottom = (yb * w + x) * 4;
        const rb = data[idxBottom + 0] || 0;
        const gb = data[idxBottom + 1] || 0;
        const bb = data[idxBottom + 2] || 0;
        const ab = data[idxBottom + 3] || 255;

        const art = at / 255;
        const arb = ab / 255;
        const rTop = Math.round(rt * art + base.r * (1 - art));
        const gTop = Math.round(gt * art + base.g * (1 - art));
        const bTop = Math.round(bt * art + base.b * (1 - art));
        const rBottom = Math.round(rb * arb + base.r * (1 - arb));
        const gBottom = Math.round(gb * arb + base.g * (1 - arb));
        const bBottom = Math.round(bb * arb + base.b * (1 - arb));

        row += `\u001b[38;2;${rTop};${gTop};${bTop}m\u001b[48;2;${rBottom};${gBottom};${bBottom}m▀`;
      }
      row += COLORS.reset;
      lines.push(row);
    }
    return lines.join("\n");
  } catch {
    return "";
  }
}

async function renderCli(): Promise<string> {
  const lines: string[] = [];

  // Background block (not all terminals respect persistent bg, but set once)
  lines.push(COLORS.base);

  // Avatar block (pixelated)
  const avatar = await renderAvatarAnsi(48);
  if (avatar) {
    lines.push(avatar);
    lines.push("");
  }

  // Header
  lines.push(`${COLORS.mauve}${COLORS.bold}koushik mohan${COLORS.reset}`);
  lines.push(
    `${COLORS.text}i build stuff${COLORS.reset}`
  );
  lines.push("");

  // open source
  lines.push(`${COLORS.subtext0}${COLORS.bold}open source${COLORS.reset}`);
  lines.push(
    `${COLORS.text}- ${COLORS.mauve}useSend${COLORS.reset}${COLORS.text}, an open source email platform${COLORS.reset}`
  );
  lines.push(
    `${COLORS.text}- ${COLORS.mauve}splitpro${COLORS.reset}${COLORS.text}, an open source splitwise alternative${COLORS.reset}`
  );
  lines.push("");

  // work
  lines.push(`${COLORS.subtext0}${COLORS.bold}work${COLORS.reset}`);
  lines.push(
    `${COLORS.text}- ${COLORS.mauve}raindrop${COLORS.reset}${COLORS.text}, founding engineer${COLORS.reset}`
  );
  lines.push(
    `${COLORS.text}- ${COLORS.mauve}opyn${COLORS.reset}${COLORS.text}, frontend tech lead${COLORS.reset}`
  );
  lines.push(
    `${COLORS.text}- ${COLORS.mauve}zoho${COLORS.reset}${COLORS.text}, software engineer${COLORS.reset}`
  );
  lines.push("");

  // contact
  lines.push(`${COLORS.subtext0}${COLORS.bold}contact${COLORS.reset}`);
  lines.push(
    `${COLORS.subtext1}email${COLORS.reset}${COLORS.text}: ${COLORS.mauve}hey@koushik.dev${COLORS.reset}`
  );
  lines.push(
    `${COLORS.subtext1}x${COLORS.reset}${COLORS.text}: ${COLORS.mauve}https://x.com/KM_Koushik_${COLORS.reset}`
  );
  lines.push(
    `${COLORS.subtext1}github${COLORS.reset}${COLORS.text}: ${COLORS.mauve}https://github.com/KMKoushik${COLORS.reset}`
  );
  lines.push(
    `${COLORS.subtext1}linkedin${COLORS.reset}${COLORS.text}: ${COLORS.mauve}https://www.linkedin.com/in/koushik-mohan/${COLORS.reset}`
  );

  const body = padAround(lines.join("\n")) + "\n" + COLORS.reset;
  return body;
}

export async function GET() {
  const body = await renderCli();
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
}

export const runtime = "nodejs";
