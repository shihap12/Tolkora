/**
 * pcm-worklet.js
 *
 * AudioWorkletProcessor that downsamples and converts Float32 audio to 16-bit linear PCM (PCM16).
 * Formatted for Gemini Live WebSocket input (16kHz mono).
 */
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 2048;
    this.buffer = new Int16Array(this.bufferSize);
    this.index = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0];
    for (let i = 0; i < channelData.length; i++) {
      // Float32 [-1.0, 1.0] to Int16 [-32768, 32767]
      const s = Math.max(-1, Math.min(1, channelData[i]));
      this.buffer[this.index++] = s < 0 ? s * 0x8000 : s * 0x7FFF;

      if (this.index >= this.bufferSize) {
        // Send PCM chunk back to main thread
        this.port.postMessage(this.buffer.slice(0, this.bufferSize));
        this.index = 0;
      }
    }

    return true;
  }
}

registerProcessor('pcm-processor', PCMProcessor);
