import { render } from 'solid-js/web';
import { App } from './App.tsx';
import './app.css';
import './tools/schedule/schedule.css';
import './tools/schedule/paper.css';

render(() => <App />, document.getElementById('app')!);
