// The preview builds this exact file as a component. The editor displays its source.
import example from './pg-example.pdx?raw';

export const DEFAULT_SRC = example.replace(/\r\n/g, '\n').trimEnd();
