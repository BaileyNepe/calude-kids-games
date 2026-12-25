import '@fontsource/andika/400.css';
import '@fontsource/andika/700.css';
import '@fontsource/londrina-solid/latin-400.css';
import '@fontsource/londrina-solid/latin-900.css';
import { createRoot } from 'react-dom/client';
import { Stage } from './engine/stage';
import { Game } from './game';
import { App } from './ui/app';
import './ui/style.css';

const stage = new Stage(document.querySelector<HTMLCanvasElement>('#stage')!);

const game = new Game(stage);
createRoot(document.querySelector('#ui')!).render(<App game={game} />);
void game.start();
if (import.meta.env.DEV) Object.assign(window, { game, stage });
