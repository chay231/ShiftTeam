/**
 * User settings and garage page.
 */

import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {List, ListItem} from '@astryxdesign/core/List';
import {Section} from '@astryxdesign/core/Section';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

import {useState} from 'react';

import {CarSilhouette} from '../components/catalog/CarSilhouette';
import {AppLink} from '../components/layout/AppLink';
import {usePreferences} from '../data/preferences';
import type {DetailLevel, InstructionDetail} from '../data/preferences';
import {useColorMode} from '../theme/colorMode';
import type {ColorPreference} from '../theme/colorMode';

type SettingsSection = 'appearance' | 'graphics' | 'instructions' | 'garage';

const SECTIONS: Array<{id: SettingsSection; label: string}> = [
  {id: 'appearance', label: 'Внешний вид'},
  {id: 'graphics', label: '3D и графика'},
  {id: 'instructions', label: 'Инструкции'},
  {id: 'garage', label: 'Мой гараж'},
];

export function ProfilePage() {
  const {preference, setPreference} = useColorMode();
  const {prefs, updatePrefs, resetPrefs} = usePreferences();
  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');

  const scrollToSection = (id: SettingsSection) => {
    setActiveSection(id);
    document.getElementById(`settings-${id}`)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  return (
    <Layout
      height="auto"
      padding={0}
      start={
        <LayoutPanel width="clamp(200px, 18vw, 240px)" hasDivider isScrollable={false} label="Разделы настроек">
          <VStack gap={3} padding={4}>
            <Heading level={2}>
              Настройки
            </Heading>
            <List density="compact">
              {SECTIONS.map((sec) => (
                <ListItem
                  key={sec.id}
                  label={sec.label}
                  isSelected={activeSection === sec.id}
                  onClick={() => scrollToSection(sec.id)}
                />
              ))}
            </List>
          </VStack>
        </LayoutPanel>
      }
      content={
        <LayoutContent padding={0}>
          <Section padding={5}>
            <VStack gap={5} maxWidth="48rem">
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                <Heading level={1} type="display-2">
                  Настройки и гараж
                </Heading>
                <Button label="Сбросить настройки" size="sm" variant="ghost" onClick={resetPrefs} />
              </HStack>

              {/* Внешний вид */}
              <Card id="settings-appearance" padding={4}>
                <VStack gap={4}>
                  <Heading level={2}>Внешний вид</Heading>
                  <VStack gap={2}>
                    <Text type="label" color="secondary">
                      Тема оформления
                    </Text>
                    <SegmentedControl
                      label="Выбор темы оформления"
                      layout="fill"
                      value={preference}
                      onChange={(val) => setPreference(val as ColorPreference)}
                    >
                      <SegmentedControlItem value="dark" label="Тёмная" />
                      <SegmentedControlItem value="light" label="Светлая" />
                      <SegmentedControlItem value="system" label="Как в системе" />
                    </SegmentedControl>
                  </VStack>
                </VStack>
              </Card>

              {/* 3D и графика */}
              <Card id="settings-graphics" padding={4}>
                <VStack gap={4}>
                  <Heading level={2}>3D и графика</Heading>
                  <VStack gap={2}>
                    <Text type="label" color="secondary">
                      Уровень детализации рендера
                    </Text>
                    <SegmentedControl
                      label="Уровень детализации 3D-модели"
                      layout="fill"
                      value={prefs.detailLevel}
                      onChange={(val) => updatePrefs({detailLevel: val as DetailLevel})}
                    >
                      <SegmentedControlItem value="low" label="Низкий" />
                      <SegmentedControlItem value="medium" label="Средний" />
                      <SegmentedControlItem value="high" label="Высокий" />
                    </SegmentedControl>
                    <Text type="supporting" color="secondary">
                      Средний режим оптимален для большинства компьютеров и ноутбуков.
                    </Text>
                  </VStack>

                  <VStack gap={3}>
                    <Switch
                      label="Подсказки на модели"
                      description="Показывать название детали и каталожный номер при наведении"
                      value={prefs.showHints}
                      onChange={(checked) => updatePrefs({showHints: checked})}
                      labelPosition="start"
                      labelSpacing="spread"
                      width="100%"
                    />
                    <Switch
                      label="Автофокус камеры"
                      description="Подводить камеру к свечам при начале работы"
                      value={prefs.autoFocusCamera}
                      onChange={(checked) => updatePrefs({autoFocusCamera: checked})}
                      labelPosition="start"
                      labelSpacing="spread"
                      width="100%"
                    />
                    <Switch
                      label="Режим X-ray по умолчанию"
                      description="Корпус полупрозрачный, свечи и провода остаются чёткими"
                      value={prefs.xrayDefault}
                      onChange={(checked) => updatePrefs({xrayDefault: checked})}
                      labelPosition="start"
                      labelSpacing="spread"
                      width="100%"
                    />
                  </VStack>
                </VStack>
              </Card>

              {/* Инструкции */}
              <Card id="settings-instructions" padding={4}>
                <VStack gap={3}>
                  <Heading level={2}>Инструкции</Heading>
                  <VStack gap={2}>
                    <Text type="label" color="secondary">
                      Подробность шагов
                    </Text>
                    <SegmentedControl
                      label="Подробность текста инструкций"
                      layout="fill"
                      value={prefs.instructionDetail}
                      onChange={(val) => updatePrefs({instructionDetail: val as InstructionDetail})}
                    >
                      <SegmentedControlItem value="beginner" label="Новичок" />
                      <SegmentedControlItem value="experienced" label="Опытный" />
                      <SegmentedControlItem value="pro" label="Профи" />
                    </SegmentedControl>
                    <Text type="supporting" color="secondary">
                      В режиме «Профи» в списке показаны только названия шагов и активная 2D-схема.
                    </Text>
                  </VStack>
                </VStack>
              </Card>

              {/* Мой гараж */}
              <Card id="settings-garage" padding={4}>
                <VStack gap={4}>
                  <Heading level={2}>Мой гараж</Heading>
                  <Grid columns={{minWidth: 240}} gap={4} align="center">
                    <div
                      className="blueprint-grid"
                      style={{
                        padding: '1.25rem',
                        borderRadius: 'var(--radius-element)',
                        border: '1px solid var(--color-border)',
                        display: 'flex',
                        justifyContent: 'center',
                      }}
                    >
                      <CarSilhouette body="Седан" isActive />
                    </div>
                    <VStack gap={2}>
                      <Text type="large" weight="semibold">
                        ВАЗ-2107 1.5L (1982–2012)
                      </Text>
                      <Text type="supporting" color="secondary">
                        Доступна инструкция: замена свечей зажигания (6 шагов, 3D и 2D).
                      </Text>
                      <HStack gap={2}>
                        <Button
                          label="Открыть инструкцию"
                          href="/instruction/1"
                          as={AppLink}
                          variant="primary"
                          size="sm"
                        />
                      </HStack>
                    </VStack>
                  </Grid>
                  <Text type="supporting" color="secondary">
                    В версии 0.1 авторизации нет. История замен и сохранение нескольких машин появятся в следующих обновлениях.
                  </Text>
                </VStack>
              </Card>
            </VStack>
          </Section>
        </LayoutContent>
      }
    />
  );
}
