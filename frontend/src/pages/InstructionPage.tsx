/**
 * Instruction workspace: synchronized 3D engine viewer, crisp 16:10 2D manual
 * schemes with lightbox zoom, and part selection gate.
 */

import {Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useParams} from 'react-router-dom';

import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Section} from '@astryxdesign/core/Section';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

import {Check, Maximize2, Plug} from 'lucide-react';

import {loadInstruction, loadPartsManifest, resolveAssetUrl} from '../data/api';
import type {DataSource} from '../data/api';
import {usePreferences} from '../data/preferences';
import type {Instruction, InstructionStep, PartEntry, PartsManifest} from '../data/types';
import {extractCylinderSuffix, stepImageUrl} from '../data/types';

import {AppLink} from '../components/layout/AppLink';

const EngineViewer = lazy(() =>
  import('../viewer/EngineViewer').then((module) => ({default: module.EngineViewer})),
);

const SPARK_PLUG_GROUP = 'spark-plug';

type StageViewMode = '3d' | '2d';

function formatPlugButtonLabel(part: PartEntry, index: number): string {
  const match = part.label.match(/(\d+)\s*$/);
  return `Цилиндр ${match ? match[1] : index + 1}`;
}

export function InstructionPage() {
  const {id} = useParams();
  const instructionId = Number(id);
  const {prefs} = usePreferences();

  const [instruction, setInstruction] = useState<Instruction | null>(null);
  const [manifest, setManifest] = useState<PartsManifest | null>(null);
  const [source, setSource] = useState<DataSource>('api');
  const [manifestSource, setManifestSource] = useState<DataSource>('local');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');

  const [activeStep, setActiveStep] = useState(1);
  const [selectedParts, setSelectedParts] = useState<string[]>([]);
  const [stageMode, setStageMode] = useState<StageViewMode>('3d');
  const [isPlaying, setIsPlaying] = useState(false);
  const [replayToken, setReplayToken] = useState(0);
  const [isXray, setIsXray] = useState(() => prefs.xrayDefault);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  const prevUnlockedRef = useRef(false);
  const prevStepRef = useRef(activeStep);

  useEffect(() => {
    const controller = new AbortController();
    setLoadState('loading');
    setActiveStep(1);
    setSelectedParts([]);
    setManifest(null);

    loadInstruction(instructionId, controller.signal)
      .then((result) => {
        setInstruction(result.instruction);
        setSource(result.source);
        setLoadState('ready');
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setErrorMessage(
          reason instanceof Error ? reason.message : 'Не удалось загрузить инструкцию',
        );
        setLoadState('error');
      });

    return () => controller.abort();
  }, [instructionId]);

  useEffect(() => {
    if (loadState !== 'ready' || !instruction) {
      return;
    }
    const controller = new AbortController();
    loadPartsManifest(source, instruction.model3dUrl, controller.signal)
      .then((result) => {
        setManifest(result.manifest);
        setManifestSource(result.source);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setErrorMessage(
          reason instanceof Error ? reason.message : 'Манифест 3D-модели недоступен',
        );
        setLoadState('error');
      });
    return () => controller.abort();
  }, [instruction, loadState, source]);

  const partsByMesh = useMemo(() => {
    const map = new Map<string, PartEntry>();
    manifest?.parts.forEach((part) => map.set(part.mesh, part));
    return map;
  }, [manifest]);

  const replaceablePlugs = useMemo(
    () =>
      manifest?.parts.filter(
        (part) => part.group === SPARK_PLUG_GROUP && part.kind === 'old',
      ) ?? [],
    [manifest],
  );

  const togglePart = useCallback(
    (meshName: string) => {
      const part = partsByMesh.get(meshName);
      const suffix = extractCylinderSuffix(meshName);

      // Clicking a high-tension wire selects its cylinder, jumps to step 2 (wire removal), and plays once
      if (part?.group === 'high-tension-wire' && suffix) {
        const matchingPlug = replaceablePlugs.find(
          (plug) => extractCylinderSuffix(plug.mesh) === suffix,
        );
        if (matchingPlug) {
          setSelectedParts((previous) =>
            previous.includes(matchingPlug.mesh) ? previous : [...previous, matchingPlug.mesh],
          );
          const reduced =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          setActiveStep(2);
          setReplayToken((prev) => prev + 1);
          setIsPlaying(!reduced);
          return;
        }
      }

      // Clicking a new plug maps to the corresponding cylinder slot
      let targetMesh = meshName;
      if (part?.kind === 'new' && suffix) {
        const matchingPlug = replaceablePlugs.find(
          (plug) => extractCylinderSuffix(plug.mesh) === suffix,
        );
        if (matchingPlug) {
          targetMesh = matchingPlug.mesh;
        }
      }

      setSelectedParts((previous) =>
        previous.includes(targetMesh)
          ? previous.filter((name) => name !== targetMesh)
          : [...previous, targetMesh],
      );
    },
    [partsByMesh, replaceablePlugs],
  );

  const sparkPlugsSelected = useMemo(
    () => selectedParts.filter((name) => partsByMesh.get(name)?.group === SPARK_PLUG_GROUP),
    [partsByMesh, selectedParts],
  );

  const hasPickGate = replaceablePlugs.length > 0;
  const isUnlocked = !hasPickGate || sparkPlugsSelected.length > 0;

  // Trigger single-pass playback when unlocking or switching steps
  useEffect(() => {
    const stepChanged = prevStepRef.current !== activeStep;
    const justUnlocked = isUnlocked && !prevUnlockedRef.current;

    if (!isUnlocked) {
      setIsPlaying(false);
    } else if (justUnlocked || stepChanged) {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      setReplayToken((prev) => prev + 1);
      setIsPlaying(!reduced);
    }

    prevUnlockedRef.current = isUnlocked;
    prevStepRef.current = activeStep;
  }, [activeStep, isUnlocked]);

  const handleAnimationComplete = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const selectAllPlugs = useCallback(() => {
    setSelectedParts(replaceablePlugs.map((p) => p.mesh));
  }, [replaceablePlugs]);

  const clearSelection = useCallback(() => {
    setSelectedParts([]);
  }, []);

  const resolvedModelUrl = useMemo(() => {
    if (!manifest) {
      return undefined;
    }
    return resolveAssetUrl(instruction?.model3dUrl || `/models/${manifest.model}`, manifestSource);
  }, [instruction?.model3dUrl, manifest, manifestSource]);

  const resolveStepImg = useCallback(
    (step: InstructionStep) =>
      resolveAssetUrl(step.image2dUrl || stepImageUrl(step.stepNumber), source),
    [source],
  );

  if (loadState === 'loading') {
    return (
      <Section padding={5}>
        <Spinner label="Загрузка инструкции" />
      </Section>
    );
  }

  if (loadState === 'error' || !instruction) {
    return (
      <Section padding={5}>
        <EmptyState
          title="Инструкция недоступна"
          description={errorMessage || 'Проверьте соединение и попробуйте снова'}
          actions={
            <Button label="Вернуться в каталог" href="/catalog" as={AppLink} variant="primary" />
          }
        />
      </Section>
    );
  }

  const totalSteps = instruction.steps.length;
  const currentStep =
    instruction.steps.find((step) => step.stepNumber === activeStep) ?? instruction.steps[0];

  const goPrevStep = () => setActiveStep((prev) => Math.max(1, prev - 1));
  const goNextStep = () => setActiveStep((prev) => Math.min(totalSteps, prev + 1));

  const inspectorBody = (
    <VStack gap={4} padding={4}>
      <VStack gap={1}>
        <Link as={AppLink} href="/catalog" isStandalone>
          <Text type="label" color="accent">
            Все модели и каталог
          </Text>
        </Link>
        <Heading level={1} type="display-3">
          {instruction.title}
        </Heading>
        <Text type="supporting" color="secondary">
          {instruction.carModel} · 6 шагов · ключ 21 мм
          {source === 'local' ? ' · локально' : ''}
        </Text>
      </VStack>

      {/* Part picker card (shown when the model defines replaceable cylinders) */}
      {hasPickGate ? (
        <Card variant="muted" padding={4}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={2}>
              <Heading level={3}>Что меняем</Heading>
              <Button
                label={isUnlocked ? 'Сбросить' : 'Выбрать все'}
                size="sm"
                variant="ghost"
                onClick={isUnlocked ? clearSelection : selectAllPlugs}
              />
            </HStack>
            <Text type="supporting" color="secondary">
              Нажмите на свечу или бронепровод в 3D, либо выберите цилиндр ниже.
            </Text>
            <Grid columns={2} gap={2}>
              {replaceablePlugs.map((part, idx) => {
                const isSelected = selectedParts.includes(part.mesh);
                return (
                  <Button
                    key={part.mesh}
                    label={formatPlugButtonLabel(part, idx)}
                    variant={isSelected ? 'primary' : 'secondary'}
                    size="sm"
                    icon={<Icon icon={isSelected ? Check : Plug} size="sm" />}
                    onClick={() => togglePart(part.mesh)}
                    width="100%"
                  />
                );
              })}
            </Grid>
          </VStack>
        </Card>
      ) : null}

      {!isUnlocked ? (
        <Banner
          status="info"
          title="Шаги откроются после выбора свечи"
          description="Отметьте хотя бы один цилиндр на 3D-сцене или кнопками выше."
        />
      ) : (
        <VStack gap={4}>
          {/* Active 2D Scheme card */}
          {currentStep ? (
            <Card padding={0} style={{overflow: 'hidden'}}>
              <div style={{backgroundColor: 'var(--color-background-muted)'}}>
                <AspectRatio ratio={16 / 10}>
                  <img
                    src={resolveStepImg(currentStep)}
                    alt={`2D-схема шага ${currentStep.stepNumber}: ${currentStep.title}`}
                    onClick={() => setIsZoomOpen(true)}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      display: 'block',
                      cursor: 'zoom-in',
                    }}
                  />
                </AspectRatio>
              </div>
              <HStack
                hAlign="between"
                vAlign="center"
                padding={3}
                style={{borderTop: '1px solid var(--color-border)'}}
              >
                <Text type="supporting" color="secondary">
                  2D-схема · Шаг {currentStep.stepNumber} из {totalSteps}
                </Text>
                <Button
                  label="Увеличить"
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={Maximize2} size="sm" />}
                  onClick={() => setIsZoomOpen(true)}
                />
              </HStack>
            </Card>
          ) : null}

          {/* 6-step list */}
          <VStack gap={2}>
            <Heading level={2}>Порядок работы</Heading>
            <List hasDividers density="compact">
              {instruction.steps.map((step) => {
                const isActive = step.stepNumber === activeStep;
                return (
                  <ListItem
                    key={step.stepNumber}
                    label={
                      <Text weight={isActive ? 'semibold' : 'normal'}>
                        {step.stepNumber}. {step.title}
                      </Text>
                    }
                    description={
                      prefs.instructionDetail === 'pro' && !isActive ? undefined : (
                        <Text type="supporting" color="secondary">
                          {step.description}
                        </Text>
                      )
                    }
                    isSelected={isActive}
                    onClick={() => setActiveStep(step.stepNumber)}
                  />
                );
              })}
            </List>
          </VStack>
        </VStack>
      )}
    </VStack>
  );

  return (
    <>
      <Layout
        padding={0}
        height="fill"
        content={
          <LayoutContent padding={0} style={{height: '100%'}}>
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                minHeight: 'calc(100dvh - 3.5rem)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {/* Top-left view mode switcher */}
              <div
                style={{
                  position: 'absolute',
                  top: '0.75rem',
                  left: '0.75rem',
                  zIndex: 6,
                }}
              >
                <Card padding={0.5}>
                  <SegmentedControl
                    label="Режим отображения"
                    size="sm"
                    value={stageMode}
                    onChange={(val) => setStageMode(val as StageViewMode)}
                  >
                    <SegmentedControlItem value="3d" label="3D-модель" />
                    <SegmentedControlItem value="2d" label="2D-схема" />
                  </SegmentedControl>
                </Card>
              </div>

              {/* Main Stage Area */}
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {stageMode === '2d' ? (
                  <div
                    className="blueprint-grid"
                    style={{
                      flex: 1,
                      height: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '3.75rem 1.25rem 6rem',
                      overflow: 'auto',
                    }}
                  >
                    {currentStep ? (
                      <div style={{width: '100%', maxWidth: '920px'}}>
                        <Card padding={0} style={{overflow: 'hidden'}}>
                          <AspectRatio ratio={16 / 10}>
                            <img
                              src={resolveStepImg(currentStep)}
                              alt={`2D-схема шага ${currentStep.stepNumber}: ${currentStep.title}`}
                              onClick={() => setIsZoomOpen(true)}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'contain',
                                display: 'block',
                                cursor: 'zoom-in',
                              }}
                            />
                          </AspectRatio>
                        </Card>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div
                    style={{
                      flex: 1,
                      minHeight: 0,
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <div style={{flex: 1, minHeight: 0, height: '100%'}}>
                      {manifest ? (
                        <Suspense
                          fallback={
                            <VStack hAlign="center" vAlign="center" height="100%">
                              <Spinner label="Загрузка 3D-вьюера" />
                            </VStack>
                          }
                        >
                          <EngineViewer
                            manifest={manifest}
                            modelUrl={resolvedModelUrl}
                            activeStep={activeStep}
                            isUnlocked={isUnlocked}
                            selectedParts={selectedParts}
                            onSelectPart={togglePart}
                            onClearSelection={clearSelection}
                            isPlaying={isPlaying}
                            replayToken={replayToken}
                            onTogglePlay={() => setIsPlaying((p) => !p)}
                            onAnimationComplete={handleAnimationComplete}
                            isXray={isXray}
                            onToggleXray={() => setIsXray((x) => !x)}
                            detailLevel={prefs.detailLevel}
                            showHints={prefs.showHints}
                            autoFocusCamera={prefs.autoFocusCamera}
                          />
                        </Suspense>
                      ) : (
                        <VStack hAlign="center" vAlign="center" height="100%">
                          <Spinner label="Загрузка 3D-модели" />
                        </VStack>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom floating step controller bar */}
              <div
                style={{
                  position: 'absolute',
                  left: '0.75rem',
                  right: '0.75rem',
                  bottom: '0.75rem',
                  zIndex: 6,
                }}
              >
                <Card padding={3}>
                  {!isUnlocked ? (
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                      <VStack gap={0.5}>
                        <Text weight="semibold">Выберите свечи для замены</Text>
                        <Text type="supporting" color="secondary">
                          Нажмите на свечу в 3D-окне или выберите цилиндры в панели
                        </Text>
                      </VStack>
                      <HStack gap={2}>
                        <Button
                          label="Выбрать все свечи"
                          size="sm"
                          variant="primary"
                          onClick={selectAllPlugs}
                        />
                      </HStack>
                    </HStack>
                  ) : (
                    <VStack gap={2}>
                      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                        <VStack gap={0.5}>
                          <Text type="supporting" color="accent" weight="semibold">
                            Шаг {activeStep} из {totalSteps}
                          </Text>
                          <Text weight="semibold">
                            {currentStep?.title}
                          </Text>
                        </VStack>
                        <HStack gap={1.5}>
                          <Button
                            label="Назад"
                            size="sm"
                            variant="secondary"
                            isDisabled={activeStep <= 1}
                            onClick={goPrevStep}
                          />
                          <Button
                            label="Дальше"
                            size="sm"
                            variant="primary"
                            isDisabled={activeStep >= totalSteps}
                            onClick={goNextStep}
                          />
                        </HStack>
                      </HStack>
                      <ProgressBar
                        label="Прогресс шагов"
                        isLabelHidden
                        value={activeStep}
                        max={totalSteps}
                      />
                    </VStack>
                  )}
                </Card>
              </div>
            </div>
          </LayoutContent>
        }
        end={
          <LayoutPanel width="clamp(300px, 28vw, 400px)" hasDivider isScrollable label="Шаги инструкции">
            {inspectorBody}
          </LayoutPanel>
        }
      />

      {/* Full-size 2D scheme lightbox */}
      <Dialog
        isOpen={isZoomOpen && Boolean(currentStep)}
        onOpenChange={setIsZoomOpen}
        width="min(94vw, 1180px)"
        maxHeight="92dvh"
        padding={4}
      >
        {currentStep ? (
          <VStack gap={3}>
            <DialogHeader
              title={`Шаг ${currentStep.stepNumber} из ${totalSteps}: ${currentStep.title}`}
              subtitle={instruction.carModel}
              onOpenChange={setIsZoomOpen}
            />
            <div style={{backgroundColor: 'var(--color-background-muted)', borderRadius: 'var(--radius-element)'}}>
              <AspectRatio ratio={16 / 10}>
                <img
                  src={resolveStepImg(currentStep)}
                  alt={`2D-схема шага ${currentStep.stepNumber}: ${currentStep.title}`}
                  style={{width: '100%', height: '100%', objectFit: 'contain', display: 'block'}}
                />
              </AspectRatio>
            </div>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <Text type="supporting" color="secondary">
                {currentStep.description}
              </Text>
              <HStack gap={2}>
                <Button
                  label="Назад"
                  size="sm"
                  variant="secondary"
                  isDisabled={activeStep <= 1}
                  onClick={goPrevStep}
                />
                <Button
                  label="Дальше"
                  size="sm"
                  variant="primary"
                  isDisabled={activeStep >= totalSteps}
                  onClick={goNextStep}
                />
              </HStack>
            </HStack>
          </VStack>
        ) : null}
      </Dialog>
    </>
  );
}
