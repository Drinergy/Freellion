// Fonts, styles and visit counts, shared by the game and the other pages.
import '@fontsource-variable/pixelify-sans'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './styles.css'
import { countVisits } from './analytics'

if (import.meta.env.PROD) countVisits()
