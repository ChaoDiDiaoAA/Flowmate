import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// Windows supplies the recognizer. Only the generated image in this test directory is opened.
export function readSyntheticPhoto(directory: string, amount: '113.00' | '113') {
  const command = String.raw`$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing,System.Runtime.WindowsRuntime
[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
function Wait-WindowsOperation($operation,[type]$result) {
  $method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*' } | Select-Object -First 1
  $method.MakeGenericMethod($result).Invoke($null,@($operation)).GetAwaiter().GetResult()
}
$bitmap = [Drawing.Bitmap]::new(1080,1440)
$graphics = [Drawing.Graphics]::FromImage($bitmap)
$font = [Drawing.Font]::new('Arial',64)
try {
  $graphics.Clear([Drawing.Color]::White)
  $graphics.DrawString(('TOTAL ' + $env:AMOUNT),$font,[Drawing.Brushes]::Black,80,220)
  $bitmap.Save($env:PHOTO,[Drawing.Imaging.ImageFormat]::Jpeg)
} finally { $font.Dispose(); $graphics.Dispose(); $bitmap.Dispose() }
$file = Wait-WindowsOperation ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:PHOTO)) ([Windows.Storage.StorageFile])
$stream = Wait-WindowsOperation ($file.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
try {
  $decoder = Wait-WindowsOperation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $image = Wait-WindowsOperation ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
  $result = Wait-WindowsOperation ($engine.RecognizeAsync($image)) ([Windows.Media.Ocr.OcrResult])
  [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
  $result.Text
} finally { if ($image) { $image.Dispose() }; $stream.Dispose() }`;
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    env: { SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, USERPROFILE: process.env.USERPROFILE,
      PHOTO: join(directory, 'original.jpg'), AMOUNT: amount },
    windowsHide: true, encoding: 'utf8', timeout: 10000,
  });
  if (result.status !== 0) throw Error('Windows OCR unavailable: ' + result.stderr);
  return result.stdout.trim();
}

export function preparePhoto(directory: string, text: string, confirmedAmount: string) {
  if (text !== 'TOTAL ' + confirmedAmount || !/^\d+(?:\.\d{2})?$/.test(confirmedAmount)) return false;
  const content = JSON.stringify([{ type: 'text', text, bbox: [0, 0, 1080, 1440], page_idx: 0 }]);
  const pages = JSON.stringify([{ pageNumber: 1, text, blockCount: 1 }]);
  writeFileSync(join(directory, 'content.json'), content);
  writeFileSync(join(directory, 'pages.json'), pages);
  writeFileSync(join(directory, 'metadata.json'), JSON.stringify({
    schemaVersion: 1, sampleId: '000001', datasetId: 'voxel51-hq-invoice-ocr',
    sourceRecordId: 'synthetic-photo', datasetRevision: 'rev-1', qualityStatus: 'complete',
    allowedUsesClaim: ['local review'], licenseVerification: 'not_verified',
    files: ['original.jpg', 'content.json', 'pages.json'].map(path =>
      ({ path, bytes: readFileSync(join(directory, path)).length })),
  }));
  return true;
}
