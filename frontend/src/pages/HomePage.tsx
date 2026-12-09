/**
 * Home page: hero, search & quick symptoms, featured VAZ-2107 job, and vehicle shelf.
 */

import {useEffect, useMemo, useState} from 'react';

import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {Link} from '@astryxdesign/core/Link';
import {Section} from '@astryxdesign/core/Section';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';

import {Search} from 'lucide-react';

import {loadInstructionList, resolveAssetUrl} from '../data/api';
import type {DataSource} from '../data/api';
import {QUICK_SYMPTOMS, VEHICLE_MODELS} from '../data/catalog';
import {instructionSearchText, matchesSearchQuery, vehicleSearchText} from '../data/search';
import type {InstructionSummary} from '../data/types';
import {stepImageUrl} from '../data/types';

import {CarSilhouette} from '../components/catalog/CarSilhouette';
import {InstructionCard} from '../components/catalog/InstructionCard';
import {createHighlighter} from '../components/catalog/highlight';
import {AppLink} from '../components/layout/AppLink';

export function HomePage() {
  const [items, setItems] = useState<InstructionSummary[] | null>(null);
  const [source, setSource] = useState<DataSource>('api');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    loadInstructionList(controller.signal)
      .then((result) => {
        setItems(result.items);
        setSource(result.source);
      })
      .catch(() => setItems([]));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    if (!items) {
      return [];
    }
    if (!query.trim()) {
      return items;
    }
    return items.filter((item) => {
      const matchedModel = VEHICLE_MODELS.find(
        (m) =>
          m.instructionId === item.id ||
          item.carModel.toLowerCase().includes(m.name.toLowerCase()),
      );
      return matchesSearchQuery(instructionSearchText(item, matchedModel), query);
    });
  }, [items, query]);

  const filteredVehicles = useMemo(() => {
    if (!query.trim()) {
      return VEHICLE_MODELS;
    }
    return VEHICLE_MODELS.filter((m) => {
      const matchesVehicle = matchesSearchQuery(vehicleSearchText(m), query);
      const matchesLinked = (items ?? []).some(
        (inst) =>
          (inst.id === m.instructionId ||
            inst.carModel.toLowerCase().includes(m.name.toLowerCase())) &&
          matchesSearchQuery(instructionSearchText(inst, m), query),
      );
      return matchesVehicle || matchesLinked;
    });
  }, [items, query]);

  const highlight = useMemo(() => createHighlighter(query), [query]);
  const isSearching = query.trim().length > 0;
  const featured = filtered[0] ?? null;

  return (
    <Section padding={5}>
      <VStack gap={6} maxWidth="1240px" style={{margin: '0 auto', width: '100%'}}>
        {/* Hero + Search */}
        <VStack gap={4} maxWidth="48rem">
          <Heading level={1} type="display-2">
            Ремонт с 3D-моделью узла
          </Heading>
          <Text type="large" color="secondary">
            Пошаговые 2D-схемы и интерактивная модель двигателя в браузере.
            Нажмите на нужную деталь и смотрите порядок работы.
          </Text>

          <VStack gap={2}>
            <TextInput
              type="search"
              label="Поиск по модели или проблеме"
              isLabelHidden
              placeholder="Модель или проблема, например свечи, ВАЗ-2107"
              value={query}
              onChange={setQuery}
              hasClear
              startIcon={<Icon icon={Search} />}
            />
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Text type="supporting" color="secondary">
                Частые запросы:
              </Text>
              {QUICK_SYMPTOMS.map((symptom) => {
                const isActive = query.trim().toLowerCase() === symptom.query.toLowerCase();
                return (
                  <Button
                    key={symptom.id}
                    label={symptom.label}
                    size="sm"
                    variant={isActive ? 'primary' : 'secondary'}
                    onClick={() => setQuery(isActive ? '' : symptom.query)}
                  />
                );
              })}
              {isSearching ? (
                <Button
                  label="Сбросить"
                  size="sm"
                  variant="ghost"
                  onClick={() => setQuery('')}
                />
              ) : null}
            </HStack>
          </VStack>
        </VStack>

        {/* Featured Available Instruction or Search Results */}
        {items === null ? (
          <Spinner label="Загрузка инструкций" />
        ) : filtered.length === 0 && filteredVehicles.length === 0 ? (
          <EmptyState
            title="Ничего не нашлось"
            description="Попробуйте другой запрос или откройте полный каталог моделей."
            actions={
              <HStack gap={2}>
                <Button label="Сбросить поиск" variant="secondary" onClick={() => setQuery('')} />
                <Button label="Открыть каталог" href="/catalog" as={AppLink} variant="primary" />
              </HStack>
            }
          />
        ) : isSearching ? (
          filtered.length > 0 ? (
            <VStack gap={3}>
              <Heading level={2}>Результаты поиска</Heading>
              <Grid columns={{minWidth: 320}} gap={4}>
                {filtered.map((item) => (
                  <InstructionCard
                    key={item.id}
                    instruction={item}
                    source={source}
                    highlight={highlight}
                  />
                ))}
              </Grid>
            </VStack>
          ) : null
        ) : featured ? (
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <Heading level={2}>Доступная инструкция</Heading>
              <Link as={AppLink} href="/catalog" isStandalone>
                <Text type="label" color="accent">
                  Весь каталог
                </Text>
              </Link>
            </HStack>
            <Card padding={0} style={{overflow: 'hidden'}}>
              <Grid columns={{minWidth: 340}} gap={0} align="center">
                <Link as={AppLink} href={`/instruction/${featured.id}`} display="block">
                  <div
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 10',
                      backgroundColor: 'var(--color-background-muted)',
                    }}
                  >
                    <img
                      src={resolveAssetUrl(stepImageUrl(1), source)}
                      alt={`Схема: ${featured.title}`}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  </div>
                </Link>
                <VStack gap={4} padding={5} vAlign="center">
                  <VStack gap={2}>
                    <Text type="label" color="accent">
                      {featured.carModel}
                    </Text>
                    <Heading level={3}>
                      {featured.title}
                    </Heading>
                    <Text color="secondary">
                      Полный цикл работы: снятие бронепроводов, очистка колодцев,
                      выкручивание старых и установка новых свечей с синхронной
                      3D-анимацией каждого шага.
                    </Text>
                  </VStack>
                  <HStack gap={3} wrap="wrap">
                    <Text type="supporting" color="secondary">
                      6 шагов
                    </Text>
                    <Text type="supporting" color="secondary">
                      Ключ на 21 мм
                    </Text>
                    <Text type="supporting" color="secondary">
                      20–30 минут
                    </Text>
                  </HStack>
                  <HStack gap={2} wrap="wrap">
                    <Button
                      label="Открыть 3D-инструкцию"
                      href={`/instruction/${featured.id}`}
                      as={AppLink}
                      variant="primary"
                    />
                    <Button
                      label="Каталог моделей"
                      href="/catalog"
                      as={AppLink}
                      variant="secondary"
                    />
                  </HStack>
                </VStack>
              </Grid>
            </Card>
          </VStack>
        ) : null}

        {/* Vehicle models shelf */}
        {filteredVehicles.length > 0 ? (
          <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <VStack gap={0.5}>
              <Heading level={2}>Список моделей</Heading>
              <Text type="supporting" color="secondary">
                Выберите автомобиль, затем узел или задачу
                {source === 'local' ? ' · автономный каталог' : ''}
              </Text>
            </VStack>
            <Link as={AppLink} href="/catalog" isStandalone>
              <Text type="label" color="accent">
                Фильтры и все модели
              </Text>
            </Link>
          </HStack>

          <Grid columns={{minWidth: 240}} gap={4}>
            {filteredVehicles.slice(0, 8).map((vehicle) => {
              const isReady = vehicle.status === 'ready' && vehicle.instructionId;
              const content = (
                <Card padding={0} style={{overflow: 'hidden', height: '100%'}}>
                  <div
                    className="blueprint-grid"
                    style={{
                      padding: '1.25rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderBottom: '1px solid var(--color-border)',
                    }}
                  >
                    <CarSilhouette body={vehicle.body} isActive={Boolean(isReady)} />
                  </div>
                  <VStack gap={1} padding={4}>
                    <Text weight="semibold">
                      {isSearching ? highlight(vehicle.name) : vehicle.name}
                    </Text>
                    <HStack hAlign="between" vAlign="center" gap={2}>
                      <Text type="supporting" color="secondary">
                        {vehicle.years}
                      </Text>
                      {isReady ? (
                        <Text type="supporting" color="accent" weight="semibold">
                          1 инструкция
                        </Text>
                      ) : (
                        <Text type="supporting" color="secondary">
                          Скоро
                        </Text>
                      )}
                    </HStack>
                  </VStack>
                </Card>
              );

              return isReady ? (
                <Link
                  key={vehicle.id}
                  as={AppLink}
                  href={`/instruction/${vehicle.instructionId}`}
                  display="block"
                >
                  {content}
                </Link>
              ) : (
                <div key={vehicle.id}>{content}</div>
              );
            })}
          </Grid>
        </VStack>
        ) : null}
      </VStack>
    </Section>
  );
}
