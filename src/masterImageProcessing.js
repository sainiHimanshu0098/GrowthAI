let cvPromise;

export function loadOpenCv() {
  if (!cvPromise)
    cvPromise = import("@techstark/opencv-js")
      .then(async ({ default: module }) => {
        const cv = module instanceof Promise ? await module : module;
        return new Promise((resolve, reject) => {
          if (cv.Mat) {
            resolve({ cv });
            return;
          }
          const timer = setTimeout(
            () =>
              reject(
                new Error(
                  "Image tools could not initialize. Refresh and try again.",
                ),
              ),
            30000,
          );
          cv.onRuntimeInitialized = () => {
            clearTimeout(timer);
            resolve({ cv });
          };
        });
      })
      .catch((error) => {
        cvPromise = null;
        throw error;
      });
  return cvPromise;
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const fullCorners = () => [
  { x: 2, y: 2 },
  { x: 98, y: 2 },
  { x: 98, y: 98 },
  { x: 2, y: 98 },
];

function orderedPoints(points) {
  const center = points.reduce(
    (c, p) => ({ x: c.x + p.x / 4, y: c.y + p.y / 4 }),
    { x: 0, y: 0 },
  );
  const sorted = [...points].sort(
    (a, b) =>
      Math.atan2(a.y - center.y, a.x - center.x) -
      Math.atan2(b.y - center.y, b.x - center.x),
  );
  const first = sorted.reduce(
    (best, p, i) => (p.x + p.y < sorted[best].x + sorted[best].y ? i : best),
    0,
  );
  return [...sorted.slice(first), ...sorted.slice(0, first)];
}

function scaledCanvas(image, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function detectCardCorners(image) {
  const { cv } = await loadOpenCv();
  const canvas = scaledCanvas(image, 1200);
  const mats = [];
  const own = (mat) => {
    mats.push(mat);
    return mat;
  };
  try {
    const src = own(cv.imread(canvas)),
      gray = own(new cv.Mat()),
      blurred = own(new cv.Mat());
    const edges = own(new cv.Mat()),
      closed = own(new cv.Mat());
    const kernel = own(
      cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5)),
    );
    const contours = own(new cv.MatVector()),
      hierarchy = own(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blurred, new cv.Size(5, 5), 0);
    cv.Canny(blurred, edges, 45, 140);
    cv.morphologyEx(edges, closed, cv.MORPH_CLOSE, kernel);
    cv.findContours(
      closed,
      contours,
      hierarchy,
      cv.RETR_LIST,
      cv.CHAIN_APPROX_SIMPLE,
    );
    const total = canvas.width * canvas.height;
    let best = null,
      bestScore = 0;
    for (let i = 0; i < contours.size(); i++) {
      const contour = contours.get(i),
        approx = new cv.Mat();
      try {
        const area = Math.abs(cv.contourArea(contour));
        if (area < total * 0.06 || area > total * 0.985) continue;
        const perimeter = cv.arcLength(contour, true);
        for (const epsilon of [0.015, 0.025, 0.04]) {
          cv.approxPolyDP(contour, approx, epsilon * perimeter, true);
          if (approx.rows !== 4 || !cv.isContourConvex(approx)) continue;
          const values = approx.data32S;
          const points = orderedPoints(
            Array.from({ length: 4 }, (_, j) => ({
              x: values[j * 2],
              y: values[j * 2 + 1],
            })),
          );
          const [a, b, c, d] = points;
          const w = (distance(a, b) + distance(d, c)) / 2,
            h = (distance(a, d) + distance(b, c)) / 2;
          const ratio = Math.max(w, h) / Math.max(1, Math.min(w, h));
          if (ratio < 1.12 || ratio > 2.3) continue;
          const ratioPenalty = Math.abs(Math.log(ratio / 1.586));
          const score = (area / total) * Math.exp(-3 * ratioPenalty);
          if (score > bestScore) {
            bestScore = score;
            best = points;
          }
        }
      } finally {
        contour.delete();
        approx.delete();
      }
    }
    if (!best || bestScore < 0.025) return null;
    return best.map((p) => ({
      x: (p.x / canvas.width) * 100,
      y: (p.y / canvas.height) * 100,
    }));
  } finally {
    mats.reverse().forEach((mat) => mat.delete());
  }
}

export async function rectifyCard(image, corners) {
  const turns = corners.map((a, i) => {
    const b = corners[(i + 1) % 4],
      c = corners[(i + 2) % 4];
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  });
  if (turns.some((turn) => turn <= 0))
    throw new Error("Keep the four corners in order around the card.");
  const { cv } = await loadOpenCv();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext("2d").drawImage(image, 0, 0);
  const points = corners.map((p) => ({
    x: (p.x * image.width) / 100,
    y: (p.y * image.height) / 100,
  }));
  const [a, b, c, d] = points;
  const width = Math.max(
    2,
    Math.round(Math.max(distance(a, b), distance(d, c))),
  );
  const height = Math.max(
    2,
    Math.round(Math.max(distance(a, d), distance(b, c))),
  );
  if (width * height > 16000000 || width < 10 || height < 10)
    throw new Error("Adjust the four corners to cover the card.");
  const mats = [];
  const own = (mat) => {
    mats.push(mat);
    return mat;
  };
  try {
    const src = own(cv.imread(canvas)),
      dst = own(new cv.Mat());
    const from = own(
      cv.matFromArray(
        4,
        1,
        cv.CV_32FC2,
        points.flatMap((p) => [p.x, p.y]),
      ),
    );
    const to = own(
      cv.matFromArray(4, 1, cv.CV_32FC2, [
        0,
        0,
        width - 1,
        0,
        width - 1,
        height - 1,
        0,
        height - 1,
      ]),
    );
    const transform = own(cv.getPerspectiveTransform(from, to));
    cv.warpPerspective(
      src,
      dst,
      transform,
      new cv.Size(width, height),
      cv.INTER_LINEAR,
      cv.BORDER_CONSTANT,
      new cv.Scalar(),
    );
    const output = document.createElement("canvas");
    cv.imshow(output, dst);
    return output;
  } finally {
    mats.reverse().forEach((mat) => mat.delete());
  }
}

export async function cutoutPhoto(image, bounds) {
  const { cv } = await loadOpenCv();
  const small = scaledCanvas(image, 1000);
  const { width, height } = small;
  const mats = [];
  const own = (mat) => {
    mats.push(mat);
    return mat;
  };
  try {
    const rgba = own(cv.imread(small)),
      rgb = own(new cv.Mat());
    const mask = own(new cv.Mat()),
      bg = own(new cv.Mat()),
      fg = own(new cv.Mat());
    cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB);
    const x = Math.max(1, Math.round((width * bounds.x) / 100)),
      y = Math.max(1, Math.round((height * bounds.y) / 100));
    const w = Math.min(width - x - 1, Math.round((width * bounds.width) / 100));
    const h = Math.min(
      height - y - 1,
      Math.round((height * bounds.height) / 100),
    );
    if (w < 5 || h < 5) throw new Error("Choose a larger subject area.");
    cv.grabCut(
      rgb,
      mask,
      new cv.Rect(x, y, w, h),
      bg,
      fg,
      4,
      cv.GC_INIT_WITH_RECT,
    );
    const alpha = document.createElement("canvas");
    alpha.width = width;
    alpha.height = height;
    const ctx = alpha.getContext("2d"),
      pixels = ctx.createImageData(width, height);
    for (let i = 0; i < mask.data.length; i++) {
      pixels.data[i * 4] =
        pixels.data[i * 4 + 1] =
        pixels.data[i * 4 + 2] =
          255;
      pixels.data[i * 4 + 3] =
        mask.data[i] === cv.GC_FGD || mask.data[i] === cv.GC_PR_FGD ? 255 : 0;
    }
    ctx.putImageData(pixels, 0, 0);
    const output = document.createElement("canvas");
    output.width = image.width;
    output.height = image.height;
    const out = output.getContext("2d");
    out.drawImage(image, 0, 0);
    out.globalCompositeOperation = "destination-in";
    out.drawImage(alpha, 0, 0, output.width, output.height);
    return output;
  } finally {
    mats.reverse().forEach((mat) => mat.delete());
  }
}
