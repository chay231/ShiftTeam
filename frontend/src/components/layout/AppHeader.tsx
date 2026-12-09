/**
 * Application top navigation header using Astryx TopNav.
 */

import {useEffect, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';

import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';

import {Moon, Search, Settings, Sun} from 'lucide-react';

import {useColorMode} from '../../theme/colorMode';
import {AppLink} from './AppLink';
import {BrandMark} from './BrandMark';

const NAV_ITEMS = [
  {label: 'Главная', href: '/'},
  {label: 'Каталог', href: '/catalog'},
  {label: 'О проекте', href: '/about'},
];

export function AppHeader() {
  const {mode, toggleMode} = useColorMode();
  const location = useLocation();
  const navigate = useNavigate();
  const [headerQuery, setHeaderQuery] = useState('');

  useEffect(() => {
    if (location.pathname === '/catalog') {
      const q = new URLSearchParams(location.search).get('q') ?? '';
      setHeaderQuery((prev) => (prev.trim() === q.trim() ? prev : q));
    } else {
      setHeaderQuery('');
    }
  }, [location.pathname, location.search]);

  const handleHeaderChange = (next: string) => {
    setHeaderQuery(next);
    if (location.pathname === '/catalog') {
      const trimmed = next.trim();
      navigate(trimmed ? `/catalog?q=${encodeURIComponent(next)}` : '/catalog', {replace: true});
    }
  };

  const handleSearchSubmit = (event?: React.FormEvent) => {
    event?.preventDefault();
    const q = headerQuery.trim();
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog');
  };

  return (
    <TopNav
      label="Основная навигация"
      heading={
        <TopNavHeading
          logo={<BrandMark size={28} />}
          heading="ShiftTeam"
          headingHref="/"
          as={AppLink}
        />
      }
      startContent={
        <HStack gap={1} hAlign="start">
          {NAV_ITEMS.map((item) => (
            <TopNavItem
              key={item.href}
              label={item.label}
              href={item.href}
              as={AppLink}
              isSelected={
                item.href === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.href)
              }
            />
          ))}
        </HStack>
      }
      centerContent={
        <form
          onSubmit={handleSearchSubmit}
          style={{width: '100%', minWidth: '220px', maxWidth: '380px'}}
        >
          <TextInput
            type="search"
            label="Быстрый поиск по каталогу"
            isLabelHidden
            placeholder="Поиск: ВАЗ-2107, свечи..."
            value={headerQuery}
            onChange={handleHeaderChange}
            onEnter={() => handleSearchSubmit()}
            hasClear
            startIcon={<Icon icon={Search} size="sm" />}
          />
        </form>
      }
      endContent={
        <HStack gap={1} hAlign="end">
          <IconButton
            label={mode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            icon={<Icon icon={mode === 'dark' ? Sun : Moon} />}
            variant="secondary"
            size="sm"
            onClick={toggleMode}
          />
          <IconButton
            label="Настройки и гараж"
            icon={<Icon icon={Settings} />}
            variant={location.pathname === '/profile' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => navigate('/profile')}
          />
        </HStack>
      }
    />
  );
}
