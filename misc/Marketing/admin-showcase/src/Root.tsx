import { Composition, staticFile, type CalculateMetadataFunction } from 'remotion';
import { Showcase, type Cue, type ShowcaseProps, type SceneTiming } from './Showcase';
import narration from './narration.json';
import { FPS, OVERLAP, TAIL_SECONDS } from './timing';

type Manifest = Record<string, { file: string; seconds: number }>;
type Captions = Record<string, Cue[]>;

const load = async <T,>(file: string): Promise<T | null> => {
  try {
    return await fetch(staticFile(file)).then((r) => r.json());
  } catch {
    return null;
  }
};

const calculateMetadata: CalculateMetadataFunction<ShowcaseProps> = async () => {
  const manifest = (await load<Manifest>('audio/manifest.json')) ?? {};
  const captions = (await load<Captions>('audio/captions.json')) ?? {};
  const scenes: SceneTiming[] = narration.map((n) => {
    const clip = manifest[n.id];
    const seconds = clip ? clip.seconds + TAIL_SECONDS : n.fallbackSeconds;
    return {
      id: n.id,
      text: n.text,
      audio: clip?.file ?? null,
      cues: clip ? (captions[n.id] ?? []) : [],
      frames: Math.ceil(seconds * FPS) + OVERLAP,
    };
  });
  const total = scenes.reduce((sum, s) => sum + s.frames, 0) - OVERLAP * (scenes.length - 1);
  return { durationInFrames: total, props: { scenes } };
};

export function RemotionRoot() {
  return (
    <Composition
      id="NxtgenShowcase"
      component={Showcase}
      calculateMetadata={calculateMetadata}
      defaultProps={{ scenes: [] }}
      durationInFrames={300}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
}
