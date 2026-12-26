import type { ReactNode } from 'react';
import { useCell } from '../engine/cell';
import type { Game } from '../game';
import type { GameName } from '../save/save';
import { ChallengeScreen, LighthousePanel } from './challenge';
import { DashScreen } from './dash';
import { DevTools } from './dev';
import { FinderScreen, YearScreen } from './finder';
import { DressUp } from './finds';
import { IslandScreen } from './island';
import { CatAlbum, CharacterScreen, FirstCatScreen, Loading, PrizeScreen, Settings, Title, Topics } from './menus';
import { Places } from './places';
import { DiveScreen, PotionScreen } from './play';
import { GardenScreen, MarketScreen, StonesScreen } from './rounds';
import { ShopScreen } from './shop';
import { BalanceScreen, BridgeScreen, FactoryScreen, PostScreen, PyramidScreen, RocketScreen } from './workshops';

export function App({ game }: { game: Game }): ReactNode {
  const screen = useCell(game.screen);
  const covered = useCell(game.covered);
  const panel = useCell(game.panel);
  const leave = (from: GameName) => (): void => void game.home(from);
  return (
    <>
      <div className={`cover ${covered ? 'on' : ''}`} />
      {screen.name === 'loading' && <Loading done={screen.done} failed={screen.failed} onRetry={() => void game.start()} />}
      <main className={`screen ${screen.name === 'house' ? 'harbour' : screen.name}`} inert={covered}>
        {screen.name === 'title' && <Title game={game} />}
        {screen.name === 'character' && <CharacterScreen game={game} />}
        {screen.name === 'year' && <YearScreen game={game} again={screen.again} />}
        {screen.name === 'finder' && <FinderScreen game={game} world={screen.world} year={screen.year} />}
        {screen.name === 'first-cat' && <FirstCatScreen game={game} />}
        {(screen.name === 'harbour' || screen.name === 'house') && <IslandScreen world={screen.world} game={game} />}
        {screen.name === 'shop' && <ShopScreen world={screen.world} game={game} />}
        {screen.name === 'dive' && <DiveScreen world={screen.world} save={game.save} onLeave={leave('dive')} />}
        {screen.name === 'potion' && <PotionScreen world={screen.world} save={game.save} onLeave={leave('potion')} />}
        {screen.name === 'dash' && <DashScreen world={screen.world} save={game.save} onLeave={leave('dash')} />}
        {screen.name === 'stones' && <StonesScreen world={screen.world} save={game.save} onLeave={leave('stones')} />}
        {screen.name === 'market' && <MarketScreen world={screen.world} save={game.save} onLeave={leave('market')} />}
        {screen.name === 'garden' && <GardenScreen world={screen.world} save={game.save} onLeave={leave('garden')} />}
        {screen.name === 'post' && <PostScreen world={screen.world} save={game.save} onLeave={leave('post')} />}
        {screen.name === 'bridge' && <BridgeScreen world={screen.world} save={game.save} onLeave={leave('bridge')} />}
        {screen.name === 'rocket' && <RocketScreen world={screen.world} save={game.save} onLeave={leave('rocket')} />}
        {screen.name === 'balance' && <BalanceScreen world={screen.world} save={game.save} onLeave={leave('balance')} />}
        {screen.name === 'pyramid' && <PyramidScreen world={screen.world} save={game.save} onLeave={leave('pyramid')} />}
        {screen.name === 'factory' && <FactoryScreen world={screen.world} save={game.save} onLeave={leave('factory')} />}
        {screen.name === 'challenge' && <ChallengeScreen game={game} world={screen.world} />}
        {screen.name === 'prize' && <PrizeScreen game={game} prize={screen.prize} />}
      </main>
      {panel === 'lighthouse' && <LighthousePanel game={game} />}
      {panel === 'cats' && <CatAlbum game={game} />}
      {panel === 'treasures' && <DressUp game={game} title="The dressing-up chest" onClose={() => game.open(null)} />}
      {panel === 'places' && <Places game={game} />}
      {panel === 'topics' && <Topics game={game} />}
      {panel === 'settings' && <Settings game={game} />}
      <DevTools game={game} />
    </>
  );
}
