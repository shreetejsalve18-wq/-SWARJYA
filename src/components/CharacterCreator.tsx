import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft,
  Check,
  Plus,
  RotateCcw,
  Save,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { HISTORICAL_SHIVAJI_DEFAULT, MAVALA_PRESETS } from '../data/characters';
import { t } from '../data/translations';
import { buildCharacterRig, CharacterAnimState, CharacterRig, poseCharacterRig } from '../engine/characterBuilder';
import { buildHorseRig, HorseRig, poseHorseRig } from '../engine/horseBuilder';
import { configureRendererAndEnv } from '../engine/materials';
import {
  ArmAccessory,
  BeardStyle,
  BeltStyle,
  CharacterCategory,
  CharacterCustomization,
  FacialHairCombo,
  FacePreset,
  FootwearStyle,
  GraphicsQuality,
  HairStyle,
  HorseCoat,
  HorseCustomization,
  HorseSaddle,
  Language,
  LowerGarmentStyle,
  MoustacheStyle,
  NeckAccessory,
  OutfitStyle,
  ShieldAppearance,
  SwordAppearance,
  TilakStyle,
  TurbanStyle,
} from '../types/game';

interface CharacterCreatorProps {
  language: Language;
  quality: GraphicsQuality;
  savedCharacters: CharacterCustomization[];
  activeCharacterId: string;
  horseCustomization: HorseCustomization;
  onSaveCharacter: (char: CharacterCustomization, makeActive: boolean) => void;
  onUpdateHorse: (horse: HorseCustomization) => void;
  onClose: () => void;
}

type StudioTab =
  | 'outfits'
  | 'turbans'
  | 'hair'
  | 'beards'
  | 'moustaches'
  | 'facial_combo'
  | 'face'
  | 'accessories'
  | 'presets'
  | 'horse';

const SKIN_TONES = ['#D8A883', '#C68F68', '#B8815B', '#A46D48', '#8D5836', '#6F4226'];
const FABRIC_COLORS = ['#F4EFE4', '#D96B27', '#8F2D1D', '#1F314D', '#3D4D33', '#4A3628', '#222429', '#C49A45'];
const TURBAN_COLORS = ['#C84B24', '#D96B27', '#8E1F1F', '#F4EFE4', '#1F314D', '#D4A853', '#2E2B29'];
const HAIR_COLORS = ['#1A1715', '#2B221D', '#433328', '#5E5B58', '#8D8984'];

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  language,
  quality,
  savedCharacters,
  activeCharacterId,
  horseCustomization,
  onSaveCharacter,
  onUpdateHorse,
  onClose,
}) => {
  const initialChar =
    savedCharacters.find((c) => c.id === activeCharacterId) || HISTORICAL_SHIVAJI_DEFAULT;

  const [draft, setDraft] = useState<CharacterCustomization>({ ...initialChar });
  const [horseDraft, setHorseDraft] = useState<HorseCustomization>({ ...horseCustomization });
  const [tab, setTab] = useState<StudioTab>('outfits');
  const [previewAnim, setPreviewAnim] = useState<CharacterAnimState>('idle');
  const [renameText, setRenameText] = useState(initialChar.name);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const studioStateRef = useRef<{
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    renderer?: THREE.WebGLRenderer;
    charRig?: CharacterRig;
    horseRig?: HorseRig;
    yaw: number;
    targetYaw: number;
    zoom: number;
    targetZoom: number;
    anim: CharacterAnimState;
    showHorse: boolean;
  }>({
    yaw: 0.25,
    targetYaw: 0.25,
    zoom: 3.1,
    targetZoom: 3.1,
    anim: 'idle',
    showHorse: false,
  });

  // Check if Shivaji Maharaj matches historical default
  const isShivajiModified =
    draft.category === 'shivaji' &&
    (draft.outfitStyle !== HISTORICAL_SHIVAJI_DEFAULT.outfitStyle ||
      draft.turbanStyle !== HISTORICAL_SHIVAJI_DEFAULT.turbanStyle ||
      draft.beardStyle !== HISTORICAL_SHIVAJI_DEFAULT.beardStyle ||
      draft.moustacheStyle !== HISTORICAL_SHIVAJI_DEFAULT.moustacheStyle ||
      draft.primaryColor !== HISTORICAL_SHIVAJI_DEFAULT.primaryColor ||
      draft.turbanColor !== HISTORICAL_SHIVAJI_DEFAULT.turbanColor ||
      draft.hairStyle !== HISTORICAL_SHIVAJI_DEFAULT.hairStyle);

  // Mount Three.js Studio Viewport once
  useEffect(() => {
    const container = canvasRef.current;
    if (!container) return;

    const { renderer, scene, isSoftwareGl } = configureRendererAndEnv(container, quality);
    scene.background = new THREE.Color(0x0d1524);
    scene.fog = new THREE.FogExp2(0x0d1524, 0.035);

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 640;
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 60);
    camera.position.set(0, 1.35, 3.1);

    const hemi = new THREE.HemisphereLight(0xc2dcf5, 0x3b2c1f, 0.8);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffe7c2, 1.9);
    key.position.set(3, 5, 4);
    key.castShadow = !isSoftwareGl;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x6da4e8, 0.7);
    rim.position.set(-4, 3, -3);
    scene.add(rim);

    // Pedestal stone platform
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.6, 0.22, 32),
      new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.78, metalness: 0.12 })
    );
    plinth.position.y = -0.11;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.46, 0.025, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0xd4a853, metalness: 0.85, roughness: 0.25 })
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.01;
    scene.add(goldRing);

    studioStateRef.current.scene = scene;
    studioStateRef.current.camera = camera;
    studioStateRef.current.renderer = renderer;

    let dragging = false;
    let lastX = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      studioStateRef.current.targetYaw += dx * 0.012;
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      studioStateRef.current.targetZoom = THREE.MathUtils.clamp(
        studioStateRef.current.targetZoom + e.deltaY * 0.0025,
        1.6,
        5.2
      );
    };
    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 640;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let alive = true;

    const loop = () => {
      if (!alive) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const st = studioStateRef.current;

      st.yaw = THREE.MathUtils.damp(st.yaw, st.targetYaw, 10, dt);
      st.zoom = THREE.MathUtils.damp(st.zoom, st.targetZoom, 10, dt);

      const targetY = st.showHorse ? 1.25 : 1.05;
      camera.position.set(0, targetY + 0.2, st.zoom);
      camera.lookAt(0, targetY, 0);

      if (st.charRig && !st.showHorse) {
        st.charRig.root.rotation.y = st.yaw;
        poseCharacterRig(st.charRig, st.anim, elapsed, (elapsed * 0.8) % 1, false);
      }
      if (st.horseRig && st.showHorse) {
        st.horseRig.root.rotation.y = st.yaw;
        poseHorseRig(st.horseRig, st.anim === 'walk' ? 'trot' : 'stand', elapsed);
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(loop, 80);
      } else {
        frameId = requestAnimationFrame(loop);
      }
    };
    loop();

    return () => {
      alive = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [quality]);

  // Rebuild 3D Character or Horse whenever draft changes!
  useEffect(() => {
    const st = studioStateRef.current;
    if (!st.scene) return;
    st.showHorse = tab === 'horse';
    st.anim = previewAnim;

    if (st.charRig) {
      st.scene.remove(st.charRig.root);
      st.charRig = undefined;
    }
    if (st.horseRig) {
      st.scene.remove(st.horseRig.root);
      st.horseRig = undefined;
    }

    if (tab === 'horse') {
      const hRig = buildHorseRig(horseDraft);
      hRig.root.rotation.y = st.yaw;
      st.scene.add(hRig.root);
      st.horseRig = hRig;
      st.targetZoom = 4.2;
    } else {
      const cRig = buildCharacterRig(draft, 'sword_shield', false);
      cRig.root.rotation.y = st.yaw;
      st.scene.add(cRig.root);
      st.charRig = cRig;
    }
  }, [draft, horseDraft, tab, previewAnim]);

  const updateDraft = (patch: Partial<CharacterCustomization>) => {
    soundEngine.playClick();
    setDraft((prev) => ({
      ...prev,
      ...patch,
      isHistoricalDefault: false,
    }));
  };

  const handleCategorySwitch = (cat: CharacterCategory) => {
    soundEngine.playClick();
    if (cat === 'shivaji') {
      setDraft({ ...HISTORICAL_SHIVAJI_DEFAULT });
      setRenameText(HISTORICAL_SHIVAJI_DEFAULT.name);
    } else {
      const preset = MAVALA_PRESETS[0];
      setDraft({ ...preset, id: `custom_${Date.now()}` });
      setRenameText('Custom Mavala Warrior');
    }
  };

  const applyFacialCombo = (combo: FacialHairCombo) => {
    if (combo === 'clean') {
      updateDraft({ beardStyle: 'clean_shaven', moustacheStyle: 'none' });
    } else if (combo === 'beard_only') {
      updateDraft({
        beardStyle: draft.beardStyle === 'clean_shaven' ? 'medium_beard' : draft.beardStyle,
        moustacheStyle: 'none',
      });
    } else if (combo === 'moustache_only') {
      updateDraft({
        beardStyle: 'clean_shaven',
        moustacheStyle: draft.moustacheStyle === 'none' ? 'royal_maratha' : draft.moustacheStyle,
      });
    } else {
      updateDraft({
        beardStyle: draft.beardStyle === 'clean_shaven' ? 'medium_beard' : draft.beardStyle,
        moustacheStyle: draft.moustacheStyle === 'none' ? 'royal_maratha' : draft.moustacheStyle,
      });
    }
  };

  const currentCombo: FacialHairCombo =
    draft.beardStyle === 'clean_shaven' && draft.moustacheStyle === 'none'
      ? 'clean'
      : draft.beardStyle !== 'clean_shaven' && draft.moustacheStyle === 'none'
      ? 'beard_only'
      : draft.beardStyle === 'clean_shaven' && draft.moustacheStyle !== 'none'
      ? 'moustache_only'
      : 'beard_and_moustache';

  const handleSavePreset = (asNew = false) => {
    soundEngine.playClick();
    const toSave: CharacterCustomization = {
      ...draft,
      id: asNew ? `preset_${Date.now()}` : draft.id,
      name: renameText.trim() || draft.name,
    };
    setDraft(toSave);
    onSaveCharacter(toSave, true);
    onUpdateHorse(horseDraft);
    setSavedNotice('Saved!');
    setTimeout(() => setSavedNotice(null), 2000);
  };

  const handleResetHistorical = () => {
    soundEngine.playClick();
    const reset = { ...HISTORICAL_SHIVAJI_DEFAULT };
    setDraft(reset);
    setRenameText(reset.name);
  };

  const tabs: { id: StudioTab; label: string }[] = [
    { id: 'outfits', label: t(language, 'catOutfits') },
    { id: 'turbans', label: t(language, 'catTurbans') },
    { id: 'hair', label: t(language, 'catHair') },
    { id: 'beards', label: t(language, 'catBeard') },
    { id: 'moustaches', label: t(language, 'catMoustache') },
    { id: 'facial_combo', label: t(language, 'catFacialCombo') },
    { id: 'face', label: t(language, 'catFace') },
    { id: 'accessories', label: t(language, 'catAccessories') },
    { id: 'presets', label: t(language, 'catSave') },
    { id: 'horse', label: t(language, 'catHorse') },
  ];

  return (
    <div className="fixed inset-0 z-30 flex flex-col md:flex-row bg-[#0B111E] text-[#F5EFE6]">
      {/* Left: Live 3D Character Viewport */}
      <div className="relative flex-1 min-h-[42vh] md:h-full bg-[#0D1524] border-b md:border-b-0 md:border-r border-[#D4A853]/20">
        <div ref={canvasRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Top Bar inside 3D Viewport */}
        <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#10182B]/90 border border-[#D4A853]/30 text-sm hover:border-[#D96B27] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#D4A853]" />
            <span>{t(language, 'backToMenu')}</span>
          </button>

          {/* Historical Representation Indicator */}
          <div className="pointer-events-auto px-3 py-1.5 rounded-lg bg-[#10182B]/90 border border-[#D4A853]/30 text-xs">
            {draft.category === 'shivaji' && !isShivajiModified ? (
              <span className="text-[#D4A853] font-medium">{t(language, 'historicalDefaultBadge')}</span>
            ) : draft.category === 'shivaji' && isShivajiModified ? (
              <span className="text-[#E8925A] font-medium">{t(language, 'creativeCustomWarning')}</span>
            ) : (
              <span className="text-[#F5EFE6]/85">{t(language, 'characterMavala')}</span>
            )}
          </div>
        </div>

        {/* Bottom Camera & Animation Controls */}
        <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="flex items-center gap-1.5 bg-[#10182B]/90 border border-[#D4A853]/25 rounded-lg p-1 pointer-events-auto">
            {[
              { label: t(language, 'viewFront'), yaw: 0 },
              { label: t(language, 'viewSide'), yaw: Math.PI / 2 },
              { label: t(language, 'viewBack'), yaw: Math.PI },
            ].map((v) => (
              <button
                key={v.label}
                onClick={() => {
                  studioStateRef.current.targetYaw = v.yaw;
                }}
                className="px-2.5 py-1 text-xs rounded hover:bg-[#1B2845] text-[#F5EFE6]/85 cursor-pointer"
              >
                {v.label}
              </button>
            ))}
            <button
              onClick={() => {
                studioStateRef.current.targetZoom = Math.max(1.7, studioStateRef.current.targetZoom - 0.5);
              }}
              className="p-1.5 rounded hover:bg-[#1B2845] text-[#D4A853] cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                studioStateRef.current.targetZoom = Math.min(5.0, studioStateRef.current.targetZoom + 0.5);
              }}
              className="p-1.5 rounded hover:bg-[#1B2845] text-[#D4A853] cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[#10182B]/90 border border-[#D4A853]/25 rounded-lg p-1 pointer-events-auto">
            {(
              [
                { id: 'idle', label: t(language, 'animIdle') },
                { id: 'walk', label: t(language, 'animWalk') },
                { id: 'attack_light', label: t(language, 'animCombat') },
                { id: 'salute', label: t(language, 'animSalute') },
              ] as { id: CharacterAnimState; label: string }[]
            ).map((a) => (
              <button
                key={a.id}
                onClick={() => setPreviewAnim(a.id)}
                className={`px-2.5 py-1 text-xs rounded cursor-pointer transition-colors ${
                  previewAnim === a.id
                    ? 'bg-[#D96B27] text-white'
                    : 'text-[#F5EFE6]/75 hover:bg-[#1B2845]'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Studio Controls Panel */}
      <div className="w-full md:w-[460px] lg:w-[500px] flex flex-col h-[58vh] md:h-full bg-[#0F172A]">
        {/* Category Header: Shivaji Maharaj vs Mavala Warriors */}
        <div className="p-4 border-b border-[#D4A853]/20 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
              {t(language, 'characterCreator')}
            </h2>
            {savedNotice && (
              <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
                <Check className="w-3.5 h-3.5" /> {savedNotice}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleCategorySwitch('shivaji')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                draft.category === 'shivaji'
                  ? 'bg-[#D96B27] border-[#D96B27] text-white'
                  : 'bg-[#162038] border-[#D4A853]/20 text-[#F5EFE6]/80'
              }`}
            >
              {t(language, 'characterShivaji')}
            </button>
            <button
              onClick={() => handleCategorySwitch('mavala')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                draft.category === 'mavala'
                  ? 'bg-[#D96B27] border-[#D96B27] text-white'
                  : 'bg-[#162038] border-[#D4A853]/20 text-[#F5EFE6]/80'
              }`}
            >
              {t(language, 'characterMavala')}
            </button>
          </div>
        </div>

        {/* 10 Studio Tabs */}
        <div className="flex overflow-x-auto gap-1 px-3 py-2 border-b border-[#D4A853]/15 bg-[#0B111E]">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-[#D4A853] text-[#0B111E] font-semibold'
                  : 'text-[#F5EFE6]/75 hover:bg-[#162038]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Options Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {tab === 'outfits' && (
            <>
              <OptionGroup
                title="Upper Attire & Armour"
                options={[
                  { id: 'royal_angarkha', label: 'Royal Maratha Angarkha' },
                  { id: 'warrior_bandi', label: 'Mavala Warrior Bandi' },
                  { id: 'light_armour', label: 'Light Leather & Mirror Plate' },
                  { id: 'heavy_armour', label: 'Heavy Chaar-Aina Steel Armour' },
                  { id: 'royal_coronation', label: 'Coronation Royal Robe' },
                ]}
                value={draft.outfitStyle}
                onChange={(v) => updateDraft({ outfitStyle: v as OutfitStyle })}
              />
              <OptionGroup
                title="Lower Garment"
                options={[
                  { id: 'dhoti', label: 'Traditional Dhoti' },
                  { id: 'churidar', label: 'Churidar / Surwar' },
                  { id: 'war_skirt', label: 'Armoured Tassets' },
                ]}
                value={draft.lowerGarment}
                onChange={(v) => updateDraft({ lowerGarment: v as LowerGarmentStyle })}
              />
              <ColorSwatches
                title="Primary Fabric Color"
                colors={FABRIC_COLORS}
                value={draft.primaryColor}
                onChange={(c) => updateDraft({ primaryColor: c })}
              />
              <ColorSwatches
                title="Sash & Trim Color"
                colors={FABRIC_COLORS}
                value={draft.secondaryColor}
                onChange={(c) => updateDraft({ secondaryColor: c })}
              />
              <OptionGroup
                title="Footwear"
                options={[
                  { id: 'royal_mojari', label: 'Royal Zari Mojari' },
                  { id: 'leather_boots', label: 'Mavala Leather Boots' },
                  { id: 'sandals', label: 'Field Sandals' },
                ]}
                value={draft.footwearStyle}
                onChange={(v) => updateDraft({ footwearStyle: v as FootwearStyle })}
              />
            </>
          )}

          {tab === 'turbans' && (
            <>
              <OptionGroup
                title="Turban / Pagdi Style"
                options={[
                  { id: 'royal_pagdi', label: 'Royal Maratha Pagdi' },
                  { id: 'mavala_pheta', label: 'Mavala Warrior Pheta' },
                  { id: 'puneri_pagdi', label: 'Puneri Pagdi' },
                  { id: 'warrior_bandana', label: 'Scout Headband' },
                  { id: 'none', label: 'No Turban (Show Hair)' },
                ]}
                value={draft.turbanStyle}
                onChange={(v) => updateDraft({ turbanStyle: v as TurbanStyle })}
              />
              <ColorSwatches
                title="Turban Color"
                colors={TURBAN_COLORS}
                value={draft.turbanColor}
                onChange={(c) => updateDraft({ turbanColor: c })}
              />
              <div className="flex items-center justify-between bg-[#162038] p-3 rounded-lg border border-[#D4A853]/20">
                <span className="text-sm">Turban Kalgi / Gold Crest Decoration</span>
                <button
                  onClick={() => updateDraft({ turbanDecoration: !draft.turbanDecoration })}
                  className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                    draft.turbanDecoration ? 'bg-[#D96B27] text-white' : 'bg-[#0B111E] text-[#F5EFE6]/60'
                  }`}
                >
                  {draft.turbanDecoration ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </>
          )}

          {tab === 'hair' && (
            <>
              <OptionGroup
                title="Hairstyle"
                options={[
                  { id: 'short', label: 'Short Warrior Cut' },
                  { id: 'medium', label: 'Medium Traditional' },
                  { id: 'long', label: 'Long Flowing Hair' },
                  { id: 'tied_back', label: 'Tied-Back Bun' },
                  { id: 'warrior_topknot', label: 'Traditional Topknot' },
                ]}
                value={draft.hairStyle}
                onChange={(v) => updateDraft({ hairStyle: v as HairStyle })}
              />
              <ColorSwatches
                title="Hair & Facial Hair Color"
                colors={HAIR_COLORS}
                value={draft.hairColor}
                onChange={(c) => updateDraft({ hairColor: c })}
              />
              {draft.turbanStyle !== 'none' && (
                <p className="text-xs text-[#D4A853]">
                  Tip: Select “No Turban” in the Turbans tab to view the full crown hairstyle.
                </p>
              )}
            </>
          )}

          {tab === 'beards' && (
            <OptionGroup
              title="Beard Style"
              options={[
                { id: 'clean_shaven', label: 'Clean-Shaven' },
                { id: 'light_stubble', label: 'Light Stubble' },
                { id: 'short_beard', label: 'Short Trimmed Beard' },
                { id: 'medium_beard', label: 'Medium Maratha Beard' },
                { id: 'full_beard', label: 'Full Warrior Beard' },
              ]}
              value={draft.beardStyle}
              onChange={(v) => updateDraft({ beardStyle: v as BeardStyle })}
            />
          )}

          {tab === 'moustaches' && (
            <OptionGroup
              title="Moustache Style"
              options={[
                { id: 'none', label: 'No Moustache' },
                { id: 'thin', label: 'Thin Moustache' },
                { id: 'thick', label: 'Thick Warrior Moustache' },
                { id: 'curved', label: 'Curved Moustache' },
                { id: 'royal_maratha', label: 'Traditional Maratha Moustache' },
              ]}
              value={draft.moustacheStyle}
              onChange={(v) => updateDraft({ moustacheStyle: v as MoustacheStyle })}
            />
          )}

          {tab === 'facial_combo' && (
            <OptionGroup
              title="Facial Hair Combination"
              options={[
                { id: 'clean', label: 'No Beard & No Moustache (Clean-Shaven)' },
                { id: 'beard_only', label: 'Beard Only' },
                { id: 'moustache_only', label: 'Moustache Only' },
                { id: 'beard_and_moustache', label: 'Beard & Moustache Together' },
              ]}
              value={currentCombo}
              onChange={(v) => applyFacialCombo(v as FacialHairCombo)}
            />
          )}

          {tab === 'face' && (
            <>
              <OptionGroup
                title="Facial Build Preset"
                options={[
                  { id: 'commanding', label: 'Commanding Sovereign' },
                  { id: 'noble', label: 'Noble Statesman' },
                  { id: 'veteran', label: 'Veteran Commander' },
                  { id: 'youthful', label: 'Young Warrior' },
                ]}
                value={draft.facePreset}
                onChange={(v) => updateDraft({ facePreset: v as FacePreset })}
              />
              <ColorSwatches
                title="Skin Tone"
                colors={SKIN_TONES}
                value={draft.skinTone}
                onChange={(c) => updateDraft({ skinTone: c })}
              />
              <OptionGroup
                title="Forehead Tilak"
                options={[
                  { id: 'chandrakor', label: 'Chandrakor Crescent' },
                  { id: 'tilak_dot', label: 'Kumkum Tilak' },
                  { id: 'tripundra', label: 'Tripundra Vibhuti' },
                  { id: 'none', label: 'None' },
                ]}
                value={draft.tilakStyle}
                onChange={(v) => updateDraft({ tilakStyle: v as TilakStyle })}
              />
            </>
          )}

          {tab === 'accessories' && (
            <>
              <OptionGroup
                title="Neck Ornaments"
                options={[
                  { id: 'pearl_mala', label: 'Royal Pearl Kantha' },
                  { id: 'gold_kantha', label: 'Gold Ceremonial Necklace' },
                  { id: 'rudraksha', label: 'Rudraksha Mala' },
                  { id: 'none', label: 'None' },
                ]}
                value={draft.neckAccessory}
                onChange={(v) => updateDraft({ neckAccessory: v as NeckAccessory })}
              />
              <OptionGroup
                title="Arm Accessories"
                options={[
                  { id: 'brass_bajuband', label: 'Brass Bajuband Armlet' },
                  { id: 'steel_vambrace', label: 'Steel Gauntlets' },
                  { id: 'cloth_wraps', label: 'Mavala Cloth Wraps' },
                  { id: 'none', label: 'None' },
                ]}
                value={draft.armAccessory}
                onChange={(v) => updateDraft({ armAccessory: v as ArmAccessory })}
              />
              <OptionGroup
                title="Traditional Belt"
                options={[
                  { id: 'royal_zari', label: 'Royal Gold Kamarbandh' },
                  { id: 'saffron_sash', label: 'Saffron Waist Sash' },
                  { id: 'leather_war', label: 'War Leather Belt' },
                ]}
                value={draft.beltStyle}
                onChange={(v) => updateDraft({ beltStyle: v as BeltStyle })}
              />
              <OptionGroup
                title="Sword Style"
                options={[
                  { id: 'bhavani_talwar', label: 'Maratha Talwar' },
                  { id: 'firangi_long', label: 'Firangi Longsword' },
                  { id: 'khanda_broad', label: 'Broad Khanda' },
                  { id: 'curved_shamshir', label: 'Curved Shamshir' },
                ]}
                value={draft.swordAppearance}
                onChange={(v) => updateDraft({ swordAppearance: v as SwordAppearance })}
              />
              <OptionGroup
                title="Shield Style"
                options={[
                  { id: 'royal_dhal', label: 'Royal Brass-Boss Dhal' },
                  { id: 'saffron_emblem_dhal', label: 'Saffron War Dhal' },
                  { id: 'iron_buckler', label: 'Steel Shield' },
                ]}
                value={draft.shieldAppearance}
                onChange={(v) => updateDraft({ shieldAppearance: v as ShieldAppearance })}
              />
            </>
          )}

          {tab === 'presets' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-[#D4A853] mb-1.5">Preset Name</label>
                <input
                  type="text"
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#162038] border border-[#D4A853]/30 text-sm text-white focus:outline-none focus:border-[#D96B27]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleSavePreset(false)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> {t(language, 'saveAppearance')}
                </button>
                <button
                  onClick={() => handleSavePreset(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1A2844] hover:bg-[#233457] border border-[#D4A853]/30 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {t(language, 'newPreset')}
                </button>
                <button
                  onClick={handleResetHistorical}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1A2844] hover:bg-[#233457] border border-[#D4A853]/30 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {t(language, 'resetHistorical')}
                </button>
              </div>

              <div className="space-y-2 pt-2">
                <p className="text-xs text-[#F5EFE6]/65">Saved Character Profiles</p>
                {savedCharacters.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setDraft({ ...c });
                      setRenameText(c.name);
                      onSaveCharacter(c, true);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-left text-xs cursor-pointer ${
                      c.id === draft.id
                        ? 'bg-[#D96B27]/20 border-[#D96B27] text-white'
                        : 'bg-[#162038] border-[#D4A853]/20 text-[#F5EFE6]/85'
                    }`}
                  >
                    <span className="font-medium">{c.name}</span>
                    <span className="text-[#D4A853]">
                      {c.category === 'shivaji' ? 'Shivaji Maharaj' : 'Mavala'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'horse' && (
            <>
              <OptionGroup
                title="Horse Breed & Coat"
                options={[
                  { id: 'royal_white', label: 'Royal Maratha White' },
                  { id: 'bhimthadi_bay', label: 'Bhimthadi Bay' },
                  { id: 'kathiawari_chestnut', label: 'Kathiawari Chestnut' },
                  { id: 'midnight_black', label: 'Midnight Black' },
                  { id: 'dappled_grey', label: 'Dappled Grey' },
                ]}
                value={horseDraft.coat}
                onChange={(v) => setHorseDraft((h) => ({ ...h, coat: v as HorseCoat }))}
              />
              <OptionGroup
                title="Saddle & Caparison"
                options={[
                  { id: 'royal_velvet', label: 'Royal Velvet Saddle' },
                  { id: 'maratha_leather', label: 'Maratha Cavalry Leather' },
                  { id: 'war_caparison', label: 'Armoured War Caparison' },
                ]}
                value={horseDraft.saddle}
                onChange={(v) => setHorseDraft((h) => ({ ...h, saddle: v as HorseSaddle }))}
              />
              <ColorSwatches
                title="Saddle Cloth Color"
                colors={['#B83D1B', '#D96B27', '#1E3A5F', '#2E4C34', '#6E2626', '#C9A24D']}
                value={horseDraft.saddleColor}
                onChange={(c) => setHorseDraft((h) => ({ ...h, saddleColor: c }))}
              />
              <div className="space-y-2">
                <div className="flex items-center justify-between bg-[#162038] p-3 rounded-lg border border-[#D4A853]/20">
                  <span className="text-sm">Forehead Plume</span>
                  <button
                    onClick={() =>
                      setHorseDraft((h) => ({ ...h, decorativePlume: !h.decorativePlume }))
                    }
                    className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                      horseDraft.decorativePlume ? 'bg-[#D96B27] text-white' : 'bg-[#0B111E] text-[#F5EFE6]/60'
                    }`}
                  >
                    {horseDraft.decorativePlume ? 'On' : 'Off'}
                  </button>
                </div>
                <div className="flex items-center justify-between bg-[#162038] p-3 rounded-lg border border-[#D4A853]/20">
                  <span className="text-sm">Steel Chamfron Head Armour</span>
                  <button
                    onClick={() =>
                      setHorseDraft((h) => ({ ...h, chamfronArmour: !h.chamfronArmour }))
                    }
                    className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                      horseDraft.chamfronArmour ? 'bg-[#D96B27] text-white' : 'bg-[#0B111E] text-[#F5EFE6]/60'
                    }`}
                  >
                    {horseDraft.chamfronArmour ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sticky Studio Footer */}
        <div className="p-4 border-t border-[#D4A853]/20 bg-[#0B111E] flex items-center justify-between gap-3">
          <button
            onClick={() => handleSavePreset(false)}
            className="px-4 py-2.5 rounded-lg bg-[#162038] hover:bg-[#1E2C4D] border border-[#D4A853]/30 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {t(language, 'saveAppearance')}
          </button>
          <button
            onClick={() => {
              handleSavePreset(false);
              onClose();
            }}
            className="flex-1 px-4 py-2.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {t(language, 'applyAndPlay')}
          </button>
        </div>
      </div>
    </div>
  );
};

const OptionGroup: React.FC<{
  title: string;
  options: { id: string; label: string }[];
  value: string;
  onChange: (val: string) => void;
}> = ({ title, options, value, onChange }) => (
  <div>
    <h3 className="text-xs font-semibold text-[#D4A853] mb-2">{title}</h3>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
      {options.map((opt) => (
        <button
          key={opt.id}
          onClick={() => onChange(opt.id)}
          className={`px-3 py-2 rounded-lg text-xs text-left border transition-colors cursor-pointer ${
            value === opt.id
              ? 'bg-[#D96B27] border-[#D96B27] text-white font-semibold'
              : 'bg-[#162038] border-[#D4A853]/15 text-[#F5EFE6]/85 hover:border-[#D4A853]/50'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  </div>
);

const ColorSwatches: React.FC<{
  title: string;
  colors: string[];
  value: string;
  onChange: (val: string) => void;
}> = ({ title, colors, value, onChange }) => (
  <div>
    <h3 className="text-xs font-semibold text-[#D4A853] mb-2">{title}</h3>
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <button
          key={c}
          onClick={() => onChange(c)}
          aria-label={`Color ${c}`}
          className={`w-8 h-8 rounded-lg border-2 cursor-pointer transition-transform ${
            value.toLowerCase() === c.toLowerCase()
              ? 'border-white scale-110'
              : 'border-[#D4A853]/30 hover:scale-105'
          }`}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  </div>
);
