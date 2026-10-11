import * as THREE from 'three';

// Configure THREE.setConsoleFunction to suppress the deprecated Clock warning
// emitted by third-party canvas wrappers (such as @react-three/fiber).
if (typeof (THREE as any).setConsoleFunction === 'function') {
  (THREE as any).setConsoleFunction((type: string, message: string, ...params: any[]) => {
    if (typeof message === 'string' && message.includes('Clock: This module has been deprecated')) {
      return;
    }
    if (type === 'warn') {
      console.warn(message, ...params);
    } else if (type === 'error') {
      console.error(message, ...params);
    } else {
      console.log(message, ...params);
    }
  });
}

// Browser-level console.warn safety filter
if (typeof window !== 'undefined') {
  const originalWarn = console.warn;
  console.warn = (...args: any[]) => {
    if (typeof args[0] === 'string' && args[0].includes('Clock: This module has been deprecated')) {
      return;
    }
    originalWarn.apply(console, args);
  };
}

/**
 * Creates and initializes a modern THREE.Timer instance connected to document visibility.
 */
export function createThreeTimer(): THREE.Timer {
  const timer = new THREE.Timer();
  if (typeof document !== 'undefined') {
    timer.connect(document);
  }
  return timer;
}
