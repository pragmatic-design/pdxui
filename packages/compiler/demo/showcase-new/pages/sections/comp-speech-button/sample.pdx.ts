import type { DictationRequest } from '@pdxui/core';

// A deterministic provider: preview a hypothesis, then commit it on Finish.
export function sampleSpeech(prefix: string, interim: string, final: string) {
  return (turn: DictationRequest) => {
    turn.result(prefix, interim);
    return () => {
      turn.result(final);
      turn.end();
    };
  };
}
