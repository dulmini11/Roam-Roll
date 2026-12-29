import { engineSample } from './engineSamples'

// makes the engine loops away from the page, so nothing freezes meanwhile
self.onmessage = ({ data: { name, i, args } }) => {
  const l = engineSample(...args)
  self.postMessage({ name, i, l }, [l.data.buffer])
}
