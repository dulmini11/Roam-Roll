import './shared/assetUrl.js'
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { startButtonSounds } from './shared/uiSound'
import './style.css'

startButtonSounds()

createRoot(document.getElementById('root')).render(<App />)
