const video = document.querySelector('#camera');
const canvas = document.querySelector('#preview');
const context = canvas.getContext('2d');
const buffer = document.createElement('canvas');
const bufferContext = buffer.getContext('2d', { willReadFrequently: true });
const startButton = document.querySelector('#startButton');
const switchButton = document.querySelector('#switchButton');
const captureButton = document.querySelector('#captureButton');
const settingsButton = document.querySelector('#settingsButton');
const controls = document.querySelector('.controls');
const pixelSize = document.querySelector('#pixelSize');
const colorCount = document.querySelector('#colorCount');
const pixelSizeValue = document.querySelector('#pixelSizeValue');
const colorCountValue = document.querySelector('#colorCountValue');
const mirrorToggle = document.querySelector('#mirrorToggle');
const gridToggle = document.querySelector('#gridToggle');
const status = document.querySelector('#status');
const placeholder = document.querySelector('#placeholder');

let stream = null;
let facingMode = 'user';
let frameId = 0;

function quantize(value, levels) {
  const steps = levels - 1;
  return Math.round((value / 255) * steps) * (255 / steps);
}

function renderFrame() {
  if (!stream || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    frameId = requestAnimationFrame(renderFrame);
    return;
  }

  const pixel = Number(pixelSize.value);
  const width = video.videoWidth;
  const height = video.videoHeight;
  const smallWidth = Math.max(1, Math.ceil(width / pixel));
  const smallHeight = Math.max(1, Math.ceil(height / pixel));
  buffer.width = smallWidth;
  buffer.height = smallHeight;

  bufferContext.save();
  if (mirrorToggle.checked) {
    bufferContext.translate(smallWidth, 0);
    bufferContext.scale(-1, 1);
  }
  bufferContext.drawImage(video, 0, 0, smallWidth, smallHeight);
  bufferContext.restore();

  const image = bufferContext.getImageData(0, 0, smallWidth, smallHeight);
  const levels = Number(colorCount.value);
  for (let index = 0; index < image.data.length; index += 4) {
    image.data[index] = quantize(image.data[index], levels);
    image.data[index + 1] = quantize(image.data[index + 1], levels);
    image.data[index + 2] = quantize(image.data[index + 2], levels);
  }
  bufferContext.putImageData(image, 0, 0);

  canvas.width = smallWidth * pixel;
  canvas.height = smallHeight * pixel;
  context.imageSmoothingEnabled = false;
  context.drawImage(buffer, 0, 0, smallWidth, smallHeight, 0, 0, canvas.width, canvas.height);

  if (gridToggle.checked && pixel >= 5) {
    context.strokeStyle = 'rgba(0, 0, 0, .23)';
    context.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += pixel) {
      context.beginPath(); context.moveTo(x + .5, 0); context.lineTo(x + .5, canvas.height); context.stroke();
    }
    for (let y = 0; y <= canvas.height; y += pixel) {
      context.beginPath(); context.moveTo(0, y + .5); context.lineTo(canvas.width, y + .5); context.stroke();
    }
  }
  frameId = requestAnimationFrame(renderFrame);
}

async function startCamera() {
  cancelAnimationFrame(frameId);
  if (stream) stream.getTracks().forEach((track) => track.stop());
  mirrorToggle.checked = facingMode === 'user';
  status.textContent = '카메라 권한을 요청하는 중입니다…';
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    placeholder.classList.add('hidden');
    startButton.textContent = '카메라 다시 시작';
    switchButton.disabled = false;
    captureButton.disabled = false;
    status.textContent = `실시간 변환 중 · 픽셀 ${pixelSize.value}px · 색상 ${colorCount.value}단계`;
    renderFrame();
  } catch (error) {
    stream = null;
    const secureHint = location.protocol === 'file:' ? ' 로컬 서버(예: localhost)에서 실행해주세요.' : '';
    status.textContent = `카메라를 시작할 수 없습니다.${secureHint} (${error.name})`;
  }
}

startButton.addEventListener('click', startCamera);
switchButton.addEventListener('click', () => {
  facingMode = facingMode === 'user' ? 'environment' : 'user';
  startCamera();
});
settingsButton.addEventListener('click', () => {
  const isOpen = controls.classList.toggle('settings-open');
  settingsButton.setAttribute('aria-expanded', String(isOpen));
  settingsButton.textContent = isOpen ? '닫기' : '설정';
});
pixelSize.addEventListener('input', () => {
  pixelSizeValue.value = pixelSize.value;
  if (stream) status.textContent = `실시간 변환 중 · 픽셀 ${pixelSize.value}px · 색상 ${colorCount.value}단계`;
});
colorCount.addEventListener('input', () => {
  colorCountValue.value = colorCount.value;
  if (stream) status.textContent = `실시간 변환 중 · 픽셀 ${pixelSize.value}px · 색상 ${colorCount.value}단계`;
});
captureButton.addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `dot-camera-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});
window.addEventListener('beforeunload', () => stream?.getTracks().forEach((track) => track.stop()));
