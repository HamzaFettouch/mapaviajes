// Patch global TextDecoder to support utf-16le, which Hermes does not implement
// but expo-sqlite uses internally for reading SQLite string data.
const NativeTextDecoder = (global as any).TextDecoder as typeof TextDecoder | undefined;

class PatchedTextDecoder {
  private _encoding: string;
  private _native: TextDecoder | null = null;

  constructor(encoding?: string, options?: TextDecoderOptions) {
    this._encoding = (encoding ?? 'utf-8').toLowerCase();
    if (this._encoding !== 'utf-16le' && NativeTextDecoder) {
      this._native = new NativeTextDecoder(encoding, options);
    }
  }

  get encoding(): string {
    return this._native ? this._native.encoding : this._encoding;
  }

  decode(input?: ArrayBuffer | ArrayBufferView | null): string {
    if (this._encoding === 'utf-16le') {
      if (!input) return '';
      const buf =
        input instanceof ArrayBuffer
          ? input
          : (input as ArrayBufferView).buffer;
      const offset =
        input instanceof ArrayBuffer ? 0 : (input as ArrayBufferView).byteOffset;
      const length =
        input instanceof ArrayBuffer
          ? input.byteLength
          : (input as ArrayBufferView).byteLength;
      const bytes = new Uint8Array(buf, offset, length);
      const chars: number[] = [];
      for (let i = 0; i + 1 < bytes.length; i += 2) {
        chars.push(bytes[i] | (bytes[i + 1] << 8));
      }
      // String.fromCharCode can hit stack limits with large arrays
      return chars.reduce((s, c) => s + String.fromCharCode(c), '');
    }
    return this._native ? this._native.decode(input as any) : '';
  }
}

if (typeof (global as any).TextDecoder !== 'undefined') {
  (global as any).TextDecoder = PatchedTextDecoder;
}
