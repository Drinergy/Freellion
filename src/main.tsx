import { createRoot } from 'react-dom/client'
import '@fontsource-variable/pixelify-sans'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './styles.css'
import { App } from './App'
import { startScene } from './scene'

startScene(document.querySelector('#sea')!)
createRoot(document.querySelector('#root')!).render(<App />)
