import GridView from './components/GridView';
import {Header} from './components/Header';

export default function App() {
  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <Header />
      <GridView />
    </div>
  );
}
