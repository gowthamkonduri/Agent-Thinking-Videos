import "./index.css";
import { Composition } from "remotion";
import { MyComposition, type VideoConfig } from "./Composition";

// Default props for Remotion Studio preview only.
// At render time, agent.mjs sends a Claude-generated VideoConfig via --props.
const defaultProps: VideoConfig = {
  title: "My Product",
  subtitle: "A short tagline goes here",
  theme: "dark",
  accentColor: "#6366F1",
  duration_seconds: 5,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="MyComp"
        component={MyComposition}
        durationInFrames={150}
        fps={30}
        width={1280}
        height={720}
        defaultProps={defaultProps}
        calculateMetadata={async ({ props }) => ({
          durationInFrames: ((props as VideoConfig).duration_seconds ?? 5) * 30,
        })}
      />
    </>
  );
};
