/**
 * Catalog page with brand/body filters, search, and blueprint model shelf.
 */

import {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';

import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {Section} from '@astryxdesign/core/Section';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';

import {Search} from 'lucide-react';

import {loadInstructionList} from '../data/api';
import type {DataSource} from '../data/api';
import {QUICK_SYMPTOMS, VEHICLE_MODELS} from '../data/catalog';
import type {VehicleBodyType} from '../data/catalog';
import {instructionSearchText, matchesSearchQuery, vehicleSearchText} from '../data/search';
import type {InstructionSummary} from '../data/types';

import {CarSilhouette} from '../components/catalog/CarSilhouette';
import {InstructionCard} from '../components/catalog/InstructionCard';
import {createHighlighter} from '../components/catalog/highlight';
import {AppLink} from '../components/layout/AppLink';

const BRANDS = ['Все марки', 'ВАЗ (Lada)', 'ГАЗ'] as const;
const BODIES: Array<'Все' | VehicleBodyType> = ['Все', 'Седан', 'Хэтчбек', 'Внедорожник'];

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<InstructionSummary[] | null>(null);
  const [source, setSource] = useState<DataSource>('api');

  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [brand, setBrand] = useState<string>('Все марки');
  const [body, setBody] = useState<'Все' | VehicleBodyType>('Все');

  useEffect(() => {
    const qParam = searchParams.get('q') ?? '';
    setQuery((prev) => (prev.trim() === qParam.trim() ? prev : qParam));
  }, [searchParams]);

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

  const handleQueryChange = (next: string) => {
    setQuery(next);
    if (next.trim()) {
      setSearchParams({q: next}, {replace: true});
    } else {
      setSearchParams({}, {replace: true});
    }
  };

  const resetFilters = () => {
    setBrand('Все марки');
    setBody('Все');
    handleQueryChange('');
  };

  const needle = query.trim().toLowerCase();
  const highlight = useMemo(() => createHighlighter(query), [query]);

  const filteredInstructions = useMemo(() => {
    if (!items) {
      return [];
    }
    return items.filter((item) => {
      const matchedModel = VEHICLE_MODELS.find(
        (m) =>
          m.instructionId === item.id ||
          item.carModel.toLowerCase().includes(m.name.toLowerCase()),
      );
      if (brand !== 'Все марки') {
        const brandMatch = matchedModel
          ? matchedModel.brand === brand
          : item.carModel.toLowerCase().includes(brand.split(' ')[0].toLowerCase());
        if (!brandMatch) {
          return false;
        }
      }
      if (body !== 'Все' && matchedModel && matchedModel.body !== body) {
        return false;
      }
      if (body !== 'Все' && !matchedModel) {
        return false;
      }
      return matchesSearchQuery(instructionSearchText(item, matchedModel), query);
    });
  }, [items, brand, body, query]);

  const filteredModels = useMemo(() => {
    return VEHICLE_MODELS.filter((m) => {
      if (brand !== 'Все марки' && m.brand !== brand) {
        return false;
      }
      if (body !== 'Все' && m.body !== body) {
        return false;
      }
      if (needle) {
        const matchesVehicle = matchesSearchQuery(vehicleSearchText(m), query);
        const matchesLinkedInstruction = (items ?? []).some(
          (inst) =>
            (inst.id === m.instructionId ||
              inst.carModel.toLowerCase().includes(m.name.toLowerCase())) &&
            matchesSearchQuery(instructionSearchText(inst, m), query),
        );
        if (!matchesVehicle && !matchesLinkedInstruction) {
          return false;
        }
      }
      return true;
    });
  }, [items, brand, body, needle, query]);

  const filterPanelContent = (
    <VStack gap={5} padding={4}>
      <VStack gap={2}>
        <Text type="label" color="secondary">
          МАРКА
        </Text>
        <List density="compact">
          {BRANDS.map((b) => {
            const count =
              b === 'Все марки'
                ? VEHICLE_MODELS.length
                : VEHICLE_MODELS.filter((m) => m.brand === b).length;
            return (
              <ListItem
                key={b}
                label={b}
                endContent={
                  <Text type="supporting" color="secondary">
                    {count}
                  </Text>
                }
                isSelected={brand === b}
                onClick={() => setBrand(b)}
              />
            );
          })}
        </List>
      </VStack>

      <VStack gap={2}>
        <Text type="label" color="secondary">
          КУЗОВ
        </Text>
        <HStack gap={1.5} wrap="wrap">
          {BODIES.map((b) => (
            <Button
              key={b}
              label={b}
              size="sm"
              variant={body === b ? 'primary' : 'secondary'}
              onClick={() => setBody(b)}
            />
          ))}
        </HStack>
      </VStack>

      <Button label="Сбросить фильтры" variant="ghost" size="sm" onClick={resetFilters} />
    </VStack>
  );

  const nothingFound =
    items !== null &&
    filteredInstructions.length === 0 &&
    filteredModels.length === 0;

  return (
    <Layout
      height="auto"
      padding={0}
      start={
        <LayoutPanel width="clamp(210px, 20vw, 260px)" hasDivider isScrollable={false} label="Фильтры каталога">
          {filterPanelContent}
        </LayoutPanel>
      }
      content={
        <LayoutContent padding={0}>
          <Section padding={5}>
            <VStack gap={5} maxWidth="1040px">
              <VStack gap={1}>
                <Heading level={1} type="display-2">
                  Каталог моделей и инструкций
                </Heading>
                <Text color="secondary">
                  Выберите автомобиль, затем узел или нужную операцию
                  {source === 'local' ? ' · локальный каталог' : ''}.
                </Text>
              </VStack>

              <VStack gap={2}>
                <TextInput
                  type="search"
                  label="Поиск в каталоге"
                  isLabelHidden
                  placeholder="Модель, узел или операция, например ВАЗ-2107 или свечи"
                  value={query}
                  onChange={handleQueryChange}
                  hasClear
                  startIcon={<Icon icon={Search} />}
                />
                <HStack gap={1.5} wrap="wrap" vAlign="center">
                  <Text type="supporting" color="secondary">
                    Частые проблемы:
                  </Text>
                  {QUICK_SYMPTOMS.map((s) => {
                    const isActive = needle === s.query.toLowerCase();
                    return (
                      <Button
                        key={s.id}
                        label={s.label}
                        size="sm"
                        variant={isActive ? 'primary' : 'secondary'}
                        onClick={() => handleQueryChange(isActive ? '' : s.query)}
                      />
                    );
                  })}
                </HStack>
              </VStack>

              {items === null ? (
                <Spinner label="Загрузка каталога" />
              ) : nothingFound ? (
                <EmptyState
                  title="По фильтрам ничего не нашлось"
                  description="Сбросьте фильтры или введите другой запрос."
                  actions={
                    <Button label="Сбросить фильтры" variant="primary" onClick={resetFilters} />
                  }
                />
              ) : (
                <VStack gap={6}>
                  {filteredInstructions.length > 0 ? (
                    <VStack gap={3}>
                      <Heading level={2}>Готовые инструкции</Heading>
                      <Grid columns={{minWidth: 300}} gap={4}>
                        {filteredInstructions.map((item) => (
                          <InstructionCard
                            key={item.id}
                            instruction={item}
                            source={source}
                            highlight={needle ? highlight : undefined}
                          />
                        ))}
                      </Grid>
                    </VStack>
                  ) : null}

                  {filteredModels.length > 0 ? (
                    <VStack gap={3}>
                      <Heading level={2}>Автомобили</Heading>
                      <Grid columns={{minWidth: 220}} gap={4}>
                        {filteredModels.map((vehicle) => {
                          const isReady = vehicle.status === 'ready' && vehicle.instructionId;
                          const card = (
                            <Card padding={0} style={{overflow: 'hidden', height: '100%'}}>
                              <div
                                className="blueprint-grid"
                                style={{
                                  padding: '1.15rem 1rem',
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
                                  {needle ? highlight(vehicle.name) : vehicle.name}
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
                              {card}
                            </Link>
                          ) : (
                            <div key={vehicle.id}>{card}</div>
                          );
                        })}
                      </Grid>
                    </VStack>
                  ) : null}
                </VStack>
              )}
            </VStack>
          </Section>
        </LayoutContent>
      }
    />
  );
}
