/**
 * Instruction card with full 16:10 uncropped 2D scheme preview.
 */

import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

import {resolveAssetUrl} from '../../data/api';
import type {DataSource} from '../../data/api';
import type {InstructionSummary} from '../../data/types';
import {stepImageUrl} from '../../data/types';
import {AppLink} from '../layout/AppLink';

interface InstructionCardProps {
  instruction: InstructionSummary;
  source?: DataSource;
  highlight?: (text: string) => React.ReactNode;
}

export function InstructionCard({instruction, source = 'local', highlight}: InstructionCardProps) {
  const title = highlight ? highlight(instruction.title) : instruction.title;
  const carModel = highlight ? highlight(instruction.carModel) : instruction.carModel;

  return (
    <Card padding={0} style={{overflow: 'hidden'}}>
      <Link as={AppLink} href={`/instruction/${instruction.id}`} display="block">
        <div
          style={{
            width: '100%',
            aspectRatio: '16 / 10',
            backgroundColor: 'var(--color-background-muted)',
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <img
            src={resolveAssetUrl(stepImageUrl(1), source)}
            alt={`Схема к инструкции ${instruction.title}`}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </div>
      </Link>
      <VStack gap={3} padding={4}>
        <VStack gap={1}>
          <Text type="supporting" color="accent" weight="semibold">
            {carModel}
          </Text>
          <Link as={AppLink} href={`/instruction/${instruction.id}`}>
            <Text type="large" weight="semibold">
              {title}
            </Text>
          </Link>
          <Text type="supporting" color="secondary">
            6 шагов, 2D-схемы и интерактивная 3D-модель
          </Text>
        </VStack>
        <HStack gap={2}>
          <Button
            label="Открыть инструкцию"
            href={`/instruction/${instruction.id}`}
            as={AppLink}
            variant="primary"
            size="sm"
          />
        </HStack>
      </VStack>
    </Card>
  );
}
