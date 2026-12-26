import React from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Globe,
  Handshake,
  Landmark,
  LogOut,
  Play,
  RotateCcw,
  ScrollText,
  Settings,
  Shield,
  Swords,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { t } from '../data/translations';
import {
  CharacterCustomization,
  GamePlayMode,
  HistoricalEra,
  Language,
  PlayerAccountProfile,
  SaveData,
} from '../types/game';

interface MainMenuProps {
  saveData: SaveData;
  accountProfile: PlayerAccountProfile | null;
  hasContinue: boolean;
  playMode: GamePlayMode;
  era: HistoricalEra;
  onChangePlayMode: (mode: GamePlayMode) => void;
  onChangeEra: (era: HistoricalEra) => void;
  onOpenStrategicMap: () => void;
  onOpenArmy: () => void;
  onOpenDiplomacy: () => void;
  onOpenAdmin: () => void;
  onNewGame: () => void;
  onContinueGame: () => void;
  onOpenCreator: () => void;
  onOpenCampaign: () => void;
  onOpenWorld: () => void;
  onStartHorseRiding: () => void;
  onStartWeaponTraining: () => void;
  onOpenLibrary: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  onSwitchAccount: () => void;
  onLogout: () => void;
  onSelectActiveCharacter: (id: string) => void;
  onChangeLanguage: (lang: Language) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  accountProfile,
  hasContinue,
  playMode,
  era,
  onChangePlayMode,
  onChangeEra,
  onOpenStrategicMap,
  onOpenArmy,
  onOpenDiplomacy,
  onOpenAdmin,
  onNewGame,
  onContinueGame,
  onOpenCreator,
  onOpenCampaign,
  onOpenWorld,
  onStartHorseRiding,
  onStartWeaponTraining,
  onOpenLibrary,
  onOpenAchievements,
  onOpenSettings,
  onOpenProfile,
  onSwitchAccount,
  onLogout,
  onSelectActiveCharacter,
  onChangeLanguage,
}) => {
  const lang = saveData.settings.language;
  const activeChar: CharacterCustomization =
    saveData.savedCharacters.find((c) => c.id === saveData.activeCharacterId) ||
    saveData.savedCharacters[0];

  const handleBtn = (fn: () => void) => {
    soundEngine.unlock();
    soundEngine.playClick();
    soundEngine.startMusic();
    fn();
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none bg-gradient-to-r from-[#080d18]/92 via-[#080d18]/58 to-transparent p-5 md:p-10 overflow-y-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <div className="flex flex-wrap items-center gap-3">
          {accountProfile && (
            <button
              onClick={() => handleBtn(onOpenProfile)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#11192B]/90 border border-[#D4A853]/35 hover:border-[#D96B27] text-xs text-[#F5EFE6] cursor-pointer transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#D96B27]" />
              <span className="font-semibold text-white">{accountProfile.username}</span>
              <span className="text-[#D4A853]/80 font-mono-tabular hidden sm:inline">
                {accountProfile.playerId}
              </span>
            </button>
          )}
          <div className="text-xs md:text-sm text-[#D4A853] tracking-wide">
            <span>Level {saveData.level}</span>
            <span className="mx-2 text-[#F5EFE6]/40">·</span>
            <span className="font-mono-tabular">{saveData.xp} XP</span>
            <span className="mx-2 text-[#F5EFE6]/40">·</span>
            <span>{saveData.completedMissions.length}/36 Missions</span>
          </div>
        </div>

        {/* Account Controls & Language Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {accountProfile && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleBtn(onOpenProfile)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#11192B]/90 border border-[#D4A853]/25 hover:border-[#D4A853]/70 text-xs text-[#F5EFE6] cursor-pointer whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5 text-[#D4A853]" />
                <span>Profile</span>
              </button>
              <button
                onClick={() => handleBtn(onSwitchAccount)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#11192B]/90 border border-[#D4A853]/25 hover:border-[#D4A853]/70 text-xs text-[#F5EFE6] cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 text-[#D4A853]" />
                <span className="hidden sm:inline">Switch Account</span>
              </button>
              <button
                onClick={() => handleBtn(onLogout)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2A1418]/90 border border-red-400/35 hover:border-red-400 text-xs text-red-100 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 text-red-300" />
                <span>Logout</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 bg-[#11192B]/90 border border-[#D4A853]/25 rounded-lg p-1">
            {(['en', 'mr', 'hi'] as Language[]).map((l) => (
              <button
                key={l}
                onClick={() => handleBtn(() => onChangeLanguage(l))}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === l
                    ? 'bg-[#D96B27] text-white'
                    : 'text-[#F5EFE6]/75 hover:text-white'
                }`}
              >
                {l === 'en' ? 'English' : l === 'mr' ? 'मराठी' : 'हिन्दी'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Hero & 10-Option Menu Column */}
      <div className="my-auto py-4 max-w-2xl pointer-events-auto">
        <div className="mb-6">
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold text-[#F5EFE6] tracking-wide leading-tight text-balance">
            {t(lang, 'gameTitle')}
          </h1>
          <p className="font-display text-sm sm:text-base md:text-lg text-[#D4A853] tracking-widest mt-1.5">
            {t(lang, 'gameSubtitle')}
          </p>
        </div>

        {/* Active Playable Character Selector */}
        <div className="mb-5 bg-[#0F1729]/90 border border-[#D4A853]/25 rounded-xl p-3.5 max-w-xl">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-[#D4A853]">
              Active Warrior · {activeChar.category === 'shivaji' ? t(lang, 'characterShivaji') : t(lang, 'characterMavala')}
            </span>
            <button
              onClick={() => handleBtn(onOpenCreator)}
              className="text-xs text-[#F5EFE6]/85 hover:text-[#D96B27] underline underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'characterCreator')}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {saveData.savedCharacters.slice(0, 4).map((c) => (
              <button
                key={c.id}
                onClick={() => handleBtn(() => onSelectActiveCharacter(c.id))}
                className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  c.id === activeChar.id
                    ? 'bg-[#D96B27] border-[#D96B27] text-white font-semibold'
                    : 'bg-[#162038] border-[#D4A853]/20 text-[#F5EFE6]/80 hover:border-[#D4A853]/60'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Indian Subcontinent Mode, Era & Strategy Quick Launch */}
        <div className="mb-4 bg-[#0F1729]/90 border border-[#D4A853]/30 rounded-xl p-3 max-w-xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-lg bg-[#162038] border border-[#D4A853]/25 p-0.5 text-[11px]">
              <button
                onClick={() => handleBtn(() => onChangePlayMode('historical_campaign'))}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  playMode === 'historical_campaign'
                    ? 'bg-[#D96B27] text-white'
                    : 'text-[#F5EFE6]/75 hover:text-white'
                }`}
              >
                {t(lang, 'historicalCampaignLabel')}
              </button>
              <button
                onClick={() => handleBtn(() => onChangePlayMode('sandbox'))}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  playMode === 'sandbox'
                    ? 'bg-[#2C6E49] text-white'
                    : 'text-[#F5EFE6]/75 hover:text-white'
                }`}
              >
                {t(lang, 'sandboxLabel')}
              </button>
            </div>

            <div className="flex rounded-lg bg-[#162038] border border-[#D4A853]/25 p-0.5 text-[11px]">
              {([1646, 1659, 1674] as HistoricalEra[]).map((yr) => (
                <button
                  key={yr}
                  onClick={() => handleBtn(() => onChangeEra(yr))}
                  className={`px-2 py-1 rounded-md font-mono-tabular font-semibold cursor-pointer ${
                    era === yr ? 'bg-[#D4A853] text-[#0B111E]' : 'text-[#F5EFE6]/75 hover:text-white'
                  }`}
                >
                  {yr} CE
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <button
              onClick={() => handleBtn(onOpenStrategicMap)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#192844] hover:bg-[#22355B] border border-[#D4A853]/35 text-[11px] font-semibold text-[#F3B562] cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{t(lang, 'subcontinentMap')}</span>
            </button>
            <button
              onClick={() => handleBtn(onOpenArmy)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#192844] hover:bg-[#22355B] border border-[#D4A853]/35 text-[11px] font-semibold text-[#E8925A] cursor-pointer whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>{t(lang, 'armyCommand')}</span>
            </button>
            <button
              onClick={() => handleBtn(onOpenDiplomacy)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#192844] hover:bg-[#22355B] border border-[#D4A853]/35 text-[11px] font-semibold text-emerald-300 cursor-pointer whitespace-nowrap"
            >
              <Handshake className="w-3.5 h-3.5 shrink-0" />
              <span>{t(lang, 'diplomacyHub')}</span>
            </button>
            <button
              onClick={() => handleBtn(onOpenAdmin)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#192844] hover:bg-[#22355B] border border-[#D4A853]/35 text-[11px] font-semibold text-amber-200 cursor-pointer whitespace-nowrap"
            >
              <Landmark className="w-3.5 h-3.5 shrink-0" />
              <span>{t(lang, 'kingdomAdmin')}</span>
            </button>
          </div>
        </div>

        {/* 10 Menu Actions Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl">
          <MenuButton
            icon={<Play className="w-4 h-4" />}
            label={`1. ${t(lang, 'newGame')}`}
            primary
            onClick={() => handleBtn(onNewGame)}
          />
          <MenuButton
            icon={<RotateCcw className="w-4 h-4" />}
            label={`2. ${t(lang, 'continueGame')}`}
            disabled={!hasContinue && saveData.completedMissions.length === 0 && saveData.xp === 0}
            onClick={() => handleBtn(onContinueGame)}
          />
          <MenuButton
            icon={<UserCheck className="w-4 h-4" />}
            label={`3. ${t(lang, 'characterCreator')}`}
            onClick={() => handleBtn(onOpenCreator)}
          />
          <MenuButton
            icon={<ScrollText className="w-4 h-4" />}
            label={`4. ${t(lang, 'storyCampaign')}`}
            onClick={() => handleBtn(onOpenCampaign)}
          />
          <MenuButton
            icon={<Compass className="w-4 h-4" />}
            label={`5. ${t(lang, 'openWorld')}`}
            onClick={() => handleBtn(onOpenWorld)}
          />
          <MenuButton
            icon={<Shield className="w-4 h-4" />}
            label={`6. ${t(lang, 'horseRiding')}`}
            onClick={() => handleBtn(onStartHorseRiding)}
          />
          <MenuButton
            icon={<Swords className="w-4 h-4" />}
            label={`7. ${t(lang, 'weaponTraining')}`}
            onClick={() => handleBtn(onStartWeaponTraining)}
          />
          <MenuButton
            icon={<BookOpen className="w-4 h-4" />}
            label={`8. ${t(lang, 'historicalLibrary')}`}
            onClick={() => handleBtn(onOpenLibrary)}
          />
          <MenuButton
            icon={<Award className="w-4 h-4" />}
            label={`9. ${t(lang, 'achievements')}`}
            onClick={() => handleBtn(onOpenAchievements)}
          />
          <MenuButton
            icon={<Settings className="w-4 h-4" />}
            label={`10. ${t(lang, 'settings')}`}
            onClick={() => handleBtn(onOpenSettings)}
          />
        </div>
      </div>

      {/* Dashboard Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F5EFE6]/70 pointer-events-auto pt-3">
        <span>Raigad Fort Live 3D Backdrop · Sahyadri Mountain Range</span>
        <span className="font-semibold text-[#D4A853]">Powered by Shreetej Salve</span>
        <span>Desktop (WASD + Mouse) & Mobile Touch Supported</span>
      </div>
    </div>
  );
};

interface MenuButtonProps {
  icon: React.ReactNode;
  label: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

const MenuButton: React.FC<MenuButtonProps> = ({ icon, label, primary, disabled, onClick }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium border transition-colors text-left whitespace-nowrap cursor-pointer ${
      primary
        ? 'bg-[#D96B27] hover:bg-[#E57933] border-[#E8925A] text-white font-semibold'
        : disabled
        ? 'bg-[#10182B]/60 border-[#D4A853]/10 text-[#F5EFE6]/35 cursor-not-allowed'
        : 'bg-[#10182B]/90 hover:bg-[#192642] border-[#D4A853]/25 hover:border-[#D4A853]/70 text-[#F5EFE6]'
    }`}
  >
    <span className={primary ? 'text-white' : 'text-[#D4A853]'}>{icon}</span>
    <span className="truncate">{label}</span>
  </button>
);
