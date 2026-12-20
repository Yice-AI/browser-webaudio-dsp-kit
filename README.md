# Browser WebAudio DSP Kit

A zero-dependency, MIT-licensed browser lab for audio and songwriting developers. Open `index.html` in a modern browser or publish the folder as a static GitHub Pages site.

## Included experiments

- A five-band peaking-filter response plotter using the Web Audio API's `getFrequencyResponse()` method. Curves are sampled on a logarithmic frequency axis and combined in the linear magnitude domain.
- A local stereo WAV renderer with a synthesized test tone, 15 ms fades, peak normalization, and a hand-built 16-bit PCM RIFF encoder. The preview and download use an in-memory `Blob`.
- An English lyric meter analyzer that counts syllables with a small irregular-word dictionary plus vowel-group rules, estimates stressed beats, and groups line endings by their final vowel and consonants.

No audio, lyrics, telemetry, or third-party scripts leave the page. The source is intentionally compact so a developer can inspect and adapt each algorithm.

## Run locally

```sh
python3 -m http.server 4173
```

Then open <http://localhost:4173/>.

## License

MIT. See [LICENSE](LICENSE).

## Production Reference Implementations

- [Browser 5-Band Audio Equalizer & Bass Booster (SongCanary)](https://songcanary.com/bass-booster-and-equalizer)
- [Browser Peak Audio Normalizer & Fade-In/Out (SongCanary)](https://songcanary.com/audio-normalizer)
- [English Lyric Rhyme & Syllable Counter (SongCanary)](https://songcanary.com/rhyme-and-syllable-counter)
