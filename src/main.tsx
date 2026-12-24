import { createRoot } from 'react-dom/client'
import './look'
import { App } from './App'
import { startScene } from './scene'

startScene(document.querySelector('#sea')!)
createRoot(document.querySelector('#root')!).render(<App />)
