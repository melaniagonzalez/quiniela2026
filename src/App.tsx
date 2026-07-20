/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import { Trophy, Calendar, Table as TableIcon, Share2, Save, RotateCcw, ChevronRight, ChevronLeft, Settings, FlaskConical, Users, Plus, UserPlus, UserMinus, Trash2, Home, Search, Check, Edit, Info, Newspaper, FileText, LayoutDashboard, Eye, X, AlertTriangle, Lock, Unlock, Copy, Award, Shield, Database, Terminal, Play, Pause, TrendingUp, Sparkles, Loader2, BarChart2, Flame, Target, Star, Brain, History, Download, CloudUpload, FileSpreadsheet } from 'lucide-react';
import { TEAMS, MATCHES } from './constants';
import { TEAMS_2022, MATCHES_2022, SCORERS_MOCK } from './simulationData';
import { Prediction, GroupStanding, Match, Team, League, LeagueMember } from './types';
import { calculateStandings } from './lib/calculations';
import { cn } from './lib/utils';
import { SearchSelector } from './components/SearchSelector';

// UI Components from shadcn
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Input } from './components/ui/input';
import { Badge } from './components/ui/badge';
import { ScrollArea } from './components/ui/scroll-area';
import { Separator } from './components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/ui/table';

import { Toaster } from './components/ui/sonner';
import { toast } from 'sonner';
import { Skeleton } from './components/ui/skeleton';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { doc, setDoc, getDoc, collection, onSnapshot, query, orderBy, limit, writeBatch, where, addDoc, updateDoc, arrayUnion, arrayRemove, deleteDoc, getDocs } from 'firebase/firestore';
import { APP_VERSION } from './version';

const ADMIN_EMAILS = ['melaniagonzalez@gmail.com'];
const DYNAMIC_ADMIN_EMAILS = [...ADMIN_EMAILS];

const isAdminEmail = (email: string | null) => {
  if (!email) return false;
  const lower = email.toLowerCase();
  return DYNAMIC_ADMIN_EMAILS.includes(lower) || lower === 'melaniagonzalez@gmail.com';
};

const getDeterministicSimulationScore = (matchId: string): { home: number; away: number } => {
  let hash = 0;
  for (let i = 0; i < matchId.length; i++) {
    hash = matchId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const home = Math.abs(hash % 4); // 0 to 3 goals
  const away = Math.abs((hash >> 3) % 4); // 0 to 3 goals
  return { home, away };
};

const AVATARS_LIST = [
  { name: 'Sofia (Chica - Piel clara, pelo negro)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Sofia&skinColor=ffdbb4&hairColor=000000' },
  { name: 'Elena (Chica - Piel clara, pelo castaño)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Elena&skinColor=ffdbb4&hairColor=4a3728' },
  { name: 'Clara (Chica - Piel clara, pelo naranja)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Clara&skinColor=ffdbb4&hairColor=b55716' },
  { name: 'Luna (Chica - Piel clara, pelo rosa)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Luna&skinColor=ffdbb4&hairColor=e54b80' },
  { name: 'Maya (Chica - Piel morena, pelo negro)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Maya&skinColor=edb98a&hairColor=000000' },
  { name: 'Chloe (Chica - Piel morena, pelo castaño)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Chloe&skinColor=d28943&hairColor=4a3728' },
  { name: 'Zara (Chica - Piel negra, pelo negro)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Zara&skinColor=804005&hairColor=000000' },
  { name: 'Zoe (Chica - Piel negra, pelo azul)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Zoe&skinColor=804005&hairColor=2c45ea' },
  { name: 'Kael (Chico - Piel clara, pelo negro)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Kael&skinColor=ffdbb4&hairColor=000000' },
  { name: 'Leo (Chico - Piel clara, pelo castaño)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Leo&skinColor=ffdbb4&hairColor=4a3728' },
  { name: 'Max (Chico - Piel clara, pelo rubio)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Max&skinColor=ffdbb4&hairColor=e5c158' },
  { name: 'Oliver (Chico - Piel clara, pelo azul)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Oliver&skinColor=ffdbb4&hairColor=2c45ea' },
  { name: 'Alex (Chico - Piel morena, pelo negro)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Alex&skinColor=edb98a&hairColor=000000' },
  { name: 'Sam (Chico - Piel morena, pelo castaño)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Sam&skinColor=d28943&hairColor=4a3728' },
  { name: 'Mateo (Chico - Piel morena, pelo naranja)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Mateo&skinColor=d28943&hairColor=b55716' },
  { name: 'Ryan (Chico - Piel negra, pelo negro)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Ryan&skinColor=804005&hairColor=1c1c1c' },
  { name: 'Emma (Chica - Piel clara, pelo rubio)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Emma&skinColor=ffdbb4&hairColor=e5c158' },
  { name: 'Julia (Chica - Piel clara, pelo largo café)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Julia&skinColor=ffdbb4&hairColor=4a3728' },
  { name: 'Lucas (Chico - Piel clara, pelo verde corto)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Lucas&skinColor=ffdbb4&hairColor=2ca74a' },
  { name: 'Sara (Chica - Piel clara, pelo corto castaño)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Sara&skinColor=ffdbb4&hairColor=4a3728' },
  { name: 'Héctor (Chico - Piel morena, pelo canoso)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Hector&skinColor=edb98a&hairColor=e1e1e1' },
  { name: 'Mia (Chica - Piel morena, pelo café)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Mia&skinColor=edb98a&hairColor=4a3728' },
  { name: 'Aria (Chica - Piel clara, pelo morado)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Aria&skinColor=ffdbb4&hairColor=6c2ca7' },
  { name: 'Marta (Señora - Piel morena, pelo gris)', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Marta&skinColor=d28943&hairColor=e1e1e1' }
];

const getAvatarForUser = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash % AVATARS_LIST.length);
  return AVATARS_LIST[index].url;
};

const TEAM_TRANSLATIONS: Record<string, string> = {
  "Croatia": "Croacia",
  "Germany": "Alemania",
  "Spain": "España",
  "France": "Francia",
  "Brazil": "Brasil",
  "Italy": "Italia",
  "Japan": "Japón",
  "Morocco": "Marruecos",
  "Netherlands": "Países Bajos",
  "Switzerland": "Suiza",
  "Poland": "Polonia",
  "Denmark": "Dinamarca",
  "Belgium": "Bélgica",
  "Portugal": "Portugal",
  "Argentina": "Argentina",
  "England": "Inglaterra",
  "United States": "Estados Unidos",
  "USA": "EE. UU.",
  "Mexico": "México",
  "Uruguay": "Uruguay",
  "Saudi Arabia": "Arabia Saudita",
  "Tunisia": "Túnez",
  "Senegal": "Senegal",
  "South Korea": "Corea del Sur",
  "Ecuador": "Ecuador",
  "Canada": "Canadá",
  "Sweden": "Suecia",
  "Czechia": "República Checa",
  "Turkey": "Turquía",
  "Colombia": "Colombia",
  "Egypt": "Egipto",
  "Norway": "Noruega",
  "Scotland": "Escocia",
  "Wales": "Gales",
  "Iran": "Irán",
  "Qatar": "Qatar",
  "Australia": "Australia",
  "Algeria": "Argelia",
  "New Zealand": "Nueva Zelanda",
  "South Africa": "Sudáfrica",
  "Paraguay": "Paraguay",
  "Ghana": "Ghana",
  "Bosnia-Herzegovina": "Bosnia y Herzegovina",
  "Panama": "Panamá",
  "Cape Verde Islands": "Cabo Verde",
  "Congo DR": "RD Congo",
  "Ivory Coast": "Costa de Marfil",
  "Jordan": "Jordania",
  "Iraq": "Irak",
  "Uzbekistan": "Uzbekistán",
  "Austria": "Austria",
  "Ukraine": "Ucrania",
  "Slovakia": "Eslovaquia",
  "Slovenia": "Eslovenia",
  "Romania": "Rumania",
  "Georgia": "Georgia",
  "Albania": "Albania",
  "Hungary": "Hungría",
  "Serbia": "Serbia",
  "Greece": "Grecia",
  "Haiti": "Haití",
  "Curaçao": "Curazao"
};

const translateTeamName = (name: string): string => {
  if (!name) return name;
  return TEAM_TRANSLATIONS[name] || TEAM_TRANSLATIONS[name.trim()] || name;
};

const getTeamAcronym = (teamName?: string): string => {
  if (!teamName) return "TBD";
  
  // Translate first to match Spanish/English names correctly
  const translated = translateTeamName(teamName).trim();
  const name = translated.toUpperCase().replace(/[^A-ZÁÉÍÓÚÜÑ ]/g, "").trim();
  
  const customAbbreviations: Record<string, string> = {
    "ARGENTINA": "ARG",
    "ALEMANIA": "GER",
    "GERMANY": "GER",
    "FRANCIA": "FRA",
    "FRANCE": "FRA",
    "ESPAÑA": "ESP",
    "SPAIN": "ESP",
    "ITALIA": "ITA",
    "ITALY": "ITA",
    "PORTUGAL": "POR",
    "INGLATERRA": "ENG",
    "ENGLAND": "ENG",
    "BRASIL": "BRA",
    "BRAZIL": "BRA",
    "COLOMBIA": "COL",
    "URUGUAY": "URU",
    "CHILE": "CHI",
    "ECUADOR": "ECU",
    "PERU": "PER",
    "PERÚ": "PER",
    "VENEZUELA": "VEN",
    "PARAGUAY": "PAR",
    "BOLIVIA": "BOL",
    "ESTADOS UNIDOS": "USA",
    "EE UU": "USA",
    "EE. UU.": "USA",
    "UNITED STATES": "USA",
    "MEXICO": "MEX",
    "MÉXICO": "MEX",
    "CANADA": "CAN",
    "CANADÁ": "CAN",
    "COSTA RICA": "CRC",
    "PANAMA": "PAN",
    "PANAMÁ": "PAN",
    "JAMAICA": "JAM",
    "CROACIA": "CRO",
    "CROATIA": "CRO",
    "PAISES BAJOS": "NED",
    "PAÍSES BAJOS": "NED",
    "NETHERLANDS": "NED",
    "HOLANDA": "NED",
    "BELGICA": "BEL",
    "BÉLGICA": "BEL",
    "BELGIUM": "BEL",
    "SUIZA": "SUI",
    "SWITZERLAND": "SUI",
    "SUECIA": "SWE",
    "SWEDEN": "SWE",
    "DINAMARCA": "DEN",
    "DENMARK": "DEN",
    "ESCOCIA": "SCO",
    "SCOTLAND": "SCO",
    "HUNGRIA": "HUN",
    "HUNGRÍA": "HUN",
    "HUNGARY": "HUN",
    "RUMANIA": "ROU",
    "ROMANIA": "ROU",
    "UCRANIA": "UKR",
    "UKRAINE": "UKR",
    "ESLOVAQUIA": "SVK",
    "SLOVAKIA": "SVK",
    "ESLOVENIA": "SVN",
    "SLOVENIA": "SVN",
    "GEORGIA": "GEO",
    "TURQUIA": "TUR",
    "TURQUÍA": "TUR",
    "TURKEY": "TUR",
    "REPUBLICA CHECA": "CZE",
    "REPÚBLICA CHECA": "CZE",
    "CZECHIA": "CZE",
    "POLONIA": "POL",
    "POLAND": "POL",
    "AUSTRIA": "AUT",
    "ALBANIA": "ALB",
    "SERBIA": "SRB",
    "ARABIA SAUDITA": "KSA",
    "SAUDI ARABIA": "KSA",
    "EGIPTO": "EGY",
    "EGYPT": "EGY",
    "MARRUECOS": "MAR",
    "MOROCCO": "MAR",
    "NIGERIA": "NGA",
    "SENEGAL": "SEN",
    "SUDÁFRICA": "RSA",
    "SUDAFRICA": "RSA",
    "SOUTH AFRICA": "RSA",
    "JAPON": "JPN",
    "JAPÓN": "JPN",
    "JAPAN": "JPN",
    "COREA DEL SUR": "KOR",
    "SOUTH KOREA": "KOR",
    "AUSTRALIA": "AUS",
    "NUEVA ZELANDA": "NZL",
    "NEW ZEALAND": "NZL",
    "IRAN": "IRN",
    "IRÁN": "IRN",
    "CHAMPIONS LEAGUE": "UCL",
    "REAL MADRID": "RMD",
    "BARCELONA": "FCB",
    "FC BARCELONA": "FCB",
    "MANCHESTER CITY": "MCI",
    "MANCHESTER UNITED": "MUN",
    "LIVERPOOL": "LIV",
    "ARSENAL": "ARS",
    "CHELSEA": "CHE",
    "BAYERN MUNICH": "BAY",
    "BAYERN MÚNICH": "BAY",
    "BORUSSIA DORTMUND": "BVB",
    "PARIS SAINT-GERMAIN": "PSG",
    "PSG": "PSG",
    "INTER DE MILAN": "INT",
    "INTER MILAN": "INT",
    "AC MILAN": "ACM",
    "JUVENTUS": "JUV",
    "ATLETICO DE MADRID": "ATM",
    "ATLÉTICO DE MADRID": "ATM",
  };

  if (customAbbreviations[name]) {
    return customAbbreviations[name];
  }

  const words = name.split(/\s+/).filter(w => w.length > 0 && w !== "DE" && w !== "DEL" && w !== "EL" && w !== "LA" && w !== "LOS" && w !== "LAS" && w !== "Y" && w !== "FC");
  
  if (words.length >= 3) {
    return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
  } else if (words.length === 2) {
    const firstWord = words[0];
    const secondWord = words[1];
    if (firstWord.length >= 2) {
      return (firstWord.slice(0, 2) + secondWord[0]).toUpperCase();
    }
    return (firstWord[0] + secondWord.slice(0, 2)).toUpperCase();
  } else if (words.length === 1 && words[0].length >= 3) {
    return words[0].slice(0, 3).toUpperCase();
  }

  return translated.slice(0, 3).toUpperCase();
};

const HEADER_BANNERS = [
  { img: "/Banner_Duca.png", link: "https://ducacr.com/", alt: "Banner Duca" },
  { img: "/Banner_Visas.png", link: "https://www.instagram.com/visasya_cr?fbclid=IwY2xjawSdoBJleHRuA2FlbQIxMABicmlkETFUOG5wQnhBSnozMVVrNDdlc3J0YwZhcHBfaWQQMjIyMDM5MTc4ODIwMDg5MgABHhZtmrrcb0P3-dZKl3AHQLaq5BrnTEqml6AEdqZzJcHOI9gtsrIBY5fNSVWq_aem_rZKThYZ1gzJr7RC3E5qoBw", alt: "Banner Visas" },
  { img: "/Banner_Pizarras.png", link: "https://www.facebook.com/allsolutionscr?rdid=5npiwE1ODBWzB7ok&share_url=https%3A%2F%2Fwww.facebook.com%2Fshare%2F1GF2vjdZ3f%2F#", alt: "Banner Pizarras" },
  { img: "/Banner_Jacaranda.png", link: "https://jacarandacr.com/", alt: "Banner Jacaranda" }
];

export default function App() {
  const [headerElement, setHeaderElement] = useState<HTMLElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(101);

  const headerRef = useCallback((node: HTMLElement | null) => {
    setHeaderElement(node);
  }, []);

  useEffect(() => {
    if (!headerElement) return;

    const handleResize = () => {
      setHeaderHeight(headerElement.getBoundingClientRect().height);
    };

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });

    resizeObserver.observe(headerElement);
    handleResize();

    window.addEventListener('resize', handleResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [headerElement]);

  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const [simulatedDate, setSimulatedDate] = useState('2026-06-11T00:00:00Z');
  const [clickCount, setClickCount] = useState(0);
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBannerIndex(prev => (prev + 1) % HEADER_BANNERS.length);
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const [leagues, setLeagues] = useState<League[]>([]);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(null);
  const selectedLeague = useMemo(() => leagues.find(l => l.id === selectedLeagueId), [leagues, selectedLeagueId]);

  const [guestLeagueId, setGuestLeagueId] = useState<string | null>(() => localStorage.getItem('guest_league_id'));
  const [guestLeague, setGuestLeague] = useState<League | null>(null);

  interface RecentLeague {
    id: string;
    name: string;
    accessedAt: number;
  }

  const [recentLeagues, setRecentLeagues] = useState<RecentLeague[]>(() => {
    try {
      const list = localStorage.getItem('recent_quinielas');
      return list ? JSON.parse(list) : [];
    } catch {
      return [];
    }
  });

  const addToRecentLeagues = (id: string, name: string) => {
    setRecentLeagues(prev => {
      const filtered = prev.filter(item => item.id !== id);
      const updated = [
        { id, name, accessedAt: Date.now() },
        ...filtered
      ].slice(0, 5);
      localStorage.setItem('recent_quinielas', JSON.stringify(updated));
      return updated;
    });
  };

  const removeFromRecentLeagues = (id: string) => {
    setRecentLeagues(prev => {
      const updated = prev.filter(item => item.id !== id);
      localStorage.setItem('recent_quinielas', JSON.stringify(updated));
      return updated;
    });
  };

  const [apiTeams, setApiTeams] = useState<Team[]>([]);
  const [apiMatches, setApiMatches] = useState<Match[]>([]);
  const [apiStandings, setApiStandings] = useState<any[]>([]);
  const [apiScorers, setApiScorers] = useState<any[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [dbLastUpdated, setDbLastUpdated] = useState<string | null>(null);
  const [nowTimeState, setNowTimeState] = useState<number>(Date.now());
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);

  const handleFirebaseError = useCallback((context: string, error: any) => {
    console.error(`Error ${context}:`, error);
    if (error && (
      error.code === 'resource-exhausted' ||
      String(error.message || '').toLowerCase().includes('quota') ||
      String(error.message || '').toLowerCase().includes('resource-exhausted') ||
      String(error.code || '').toLowerCase().includes('quota') ||
      String(error.toString && error.toString()).toLowerCase().includes('quota')
    )) {
      setIsQuotaExceeded(true);
    } else {
      toast.error(`Error al cargar ${context}`);
    }
  }, []);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setNowTimeState(Date.now());
    }, 60000);
    return () => clearInterval(interval);
  }, []);
  
  useEffect(() => {
    const fetchDbStatus = async () => {
      try {
        const res = await apiFetch(`/api/db-status?t=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          if (data.lastUpdated) {
            setDbLastUpdated(data.lastUpdated);
          }
        }
      } catch (err) {
        console.error('Error fetching db status:', err);
      }
    };
    fetchDbStatus();
  }, [isSyncing]);

  const currentMatches = useMemo(() => {
    // Both modes now use 2026 data, but simulation uses local constants with mocked results
    const baseMatches = isSimulationMode ? MATCHES : (apiMatches.length > 0 ? apiMatches : MATCHES);
    let processedMatches = baseMatches.map(m => {
      const copy = { ...m };
      if (!isSimulationMode) {
        if (m.id === "m537327") {
          copy.actualHomeScore = 2;
          copy.actualAwayScore = 0;
          copy.status = "FINISHED";
        } else {
          const localMatch = MATCHES.find(lm => lm.id === m.id);
          if (localMatch) {
            if (copy.actualHomeScore === null || copy.actualHomeScore === undefined) {
              copy.actualHomeScore = localMatch.actualHomeScore;
            }
            if (copy.actualAwayScore === null || copy.actualAwayScore === undefined) {
              copy.actualAwayScore = localMatch.actualAwayScore;
            }
            if (localMatch.actualHomeScore !== null && localMatch.actualHomeScore !== undefined && 
                localMatch.actualAwayScore !== null && localMatch.actualAwayScore !== undefined &&
                (!copy.status || copy.status === 'TIMED' || copy.status === 'SCHEDULED')) {
              copy.status = localMatch.status;
            }
          }
        }
      }
      return copy;
    });
    
    if (isSimulationMode) {
      // First, map simulated scores to make them actual results in simulator mode
      processedMatches = processedMatches.map(m => {
        const isFinished = new Date(m.date) < new Date(simulatedDate);
        if (isFinished) {
          const simScore = getDeterministicSimulationScore(m.id);
          return {
            ...m,
            actualHomeScore: simScore.home,
            actualAwayScore: simScore.away
          };
        }
        return m;
      });

      // Compute group standings based on simulated results
      const groups = ['A','B','C','D','E','F','G','H','I','J','K','L'];
      const groupStandings: Record<string, { teamId: string; points: number; gd: number; gf: number }[]> = {};
      
      groups.forEach(g => {
        const groupTeams = TEAMS.filter(t => t.group === g);
        const teamStats: Record<string, { teamId: string; points: number; gd: number; gf: number }> = {};
        groupTeams.forEach(t => {
          teamStats[t.id] = { teamId: t.id, points: 0, gd: 0, gf: 0 };
        });
        
        const groupMatches = processedMatches.filter(m => m.group === g && m.matchday && m.matchday <= 3);
        groupMatches.forEach(m => {
          if (!m.homeTeamId || !m.awayTeamId) return;
          const hs = m.actualHomeScore;
          const as = m.actualAwayScore;
          if (hs !== undefined && hs !== null && as !== undefined && as !== null) {
            if (teamStats[m.homeTeamId]) {
              teamStats[m.homeTeamId].gf += hs;
              teamStats[m.homeTeamId].gd += (hs - as);
            }
            if (teamStats[m.awayTeamId]) {
              teamStats[m.awayTeamId].gf += as;
              teamStats[m.awayTeamId].gd += (as - hs);
            }
            if (hs > as) {
              if (teamStats[m.homeTeamId]) teamStats[m.homeTeamId].points += 3;
            } else if (as > hs) {
              if (teamStats[m.awayTeamId]) teamStats[m.awayTeamId].points += 3;
            } else {
              if (teamStats[m.homeTeamId]) teamStats[m.homeTeamId].points += 1;
              if (teamStats[m.awayTeamId]) teamStats[m.awayTeamId].points += 1;
            }
          }
        });
        
        groupStandings[g] = Object.values(teamStats).sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
      });

      // Find the 8 best third place teams
      const thirdPlaces: { teamId: string; points: number; gd: number; gf: number }[] = [];
      groups.forEach(g => {
        if (groupStandings[g] && groupStandings[g][2]) {
          thirdPlaces.push(groupStandings[g][2]);
        }
      });
      const bestThirdPlacesSorted = [...thirdPlaces].sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
      const best8Third = bestThirdPlacesSorted.slice(0, 8).map(x => x.teamId);

      // Helper to get winner ID of a match with tie-breaker
      const getWinnerId = (m: any) => {
        if (!m.homeTeamId || !m.awayTeamId) return '';
        const hs = m.actualHomeScore;
        const as = m.actualAwayScore;
        if (hs === undefined || hs === null || as === undefined || as === null) return '';
        if (hs > as) return m.homeTeamId;
        if (as > hs) return m.awayTeamId;
        // Deterministic tie-breaker
        let val = 0;
        for (let i = 0; i < m.id.length; i++) {
          val += m.id.charCodeAt(i);
        }
        return val % 2 === 0 ? m.homeTeamId : m.awayTeamId;
      };

      // 1. Resolve Matchday 4 (LAST_32)
      const last32Matches = processedMatches.filter(m => m.matchday === 4);
      last32Matches.forEach((m, idx) => {
        let homeId = '';
        let awayId = '';
        if (idx < 12) {
          const currentGroup = groups[idx];
          const nextGroup = groups[(idx + 1) % 12];
          homeId = groupStandings[currentGroup]?.[0]?.teamId || '';
          awayId = groupStandings[nextGroup]?.[1]?.teamId || '';
        } else {
          const thirdIdx = idx - 12; // 0, 1, 2, 3
          const oppIdx = 7 - thirdIdx; // 7, 6, 5, 4
          homeId = best8Third[thirdIdx] || '';
          awayId = best8Third[oppIdx] || '';
        }
        m.homeTeamId = (homeId || null) as any;
        m.awayTeamId = (awayId || null) as any;
      });

      // 2. Resolve Matchday 5 (ROUND_OF_16)
      const last16Matches = processedMatches.filter(m => m.matchday === 5);
      last16Matches.forEach((m, idx) => {
        const matchA = last32Matches[idx * 2];
        const matchB = last32Matches[idx * 2 + 1];
        m.homeTeamId = ((matchA ? getWinnerId(matchA) : '') || null) as any;
        m.awayTeamId = ((matchB ? getWinnerId(matchB) : '') || null) as any;
      });

      // 3. Resolve Matchday 6 (QUARTER_FINALS)
      const quarterMatches = processedMatches.filter(m => m.matchday === 6);
      quarterMatches.forEach((m, idx) => {
        const matchA = last16Matches[idx * 2];
        const matchB = last16Matches[idx * 2 + 1];
        m.homeTeamId = ((matchA ? getWinnerId(matchA) : '') || null) as any;
        m.awayTeamId = ((matchB ? getWinnerId(matchB) : '') || null) as any;
      });

      // 4. Resolve Matchday 7 (SEMI_FINALS)
      const semiMatches = processedMatches.filter(m => m.matchday === 7);
      semiMatches.forEach((m, idx) => {
        const matchA = quarterMatches[idx * 2];
        const matchB = quarterMatches[idx * 2 + 1];
        m.homeTeamId = ((matchA ? getWinnerId(matchA) : '') || null) as any;
        m.awayTeamId = ((matchB ? getWinnerId(matchB) : '') || null) as any;
      });

      // 5. Resolve Matchday 8 (FINAL and THIRD_PLACE)
      const finalMatches = processedMatches.filter(m => m.matchday === 8);
      finalMatches.forEach((m) => {
        const isThirdPlace = m.group === 'THIRD_PLACE' || m.id === 'm537389' || (m.group || '').toLowerCase().includes('tercer') || (m.group || '').toLowerCase().includes('third');
        if (isThirdPlace) {
          // Playoff for 3rd place: Losers from Semis
          const matchA = semiMatches[0];
          const matchB = semiMatches[1];
          if (matchA && matchB) {
            const winnerA = getWinnerId(matchA);
            const winnerB = getWinnerId(matchB);
            m.homeTeamId = (matchA.homeTeamId === winnerA ? matchA.awayTeamId : matchA.homeTeamId) as any;
            m.awayTeamId = (matchB.homeTeamId === winnerB ? matchB.awayTeamId : matchB.homeTeamId) as any;
          }
        } else {
          // Final: Winners from Semis
          const matchA = semiMatches[0];
          const matchB = semiMatches[1];
          m.homeTeamId = ((matchA ? getWinnerId(matchA) : '') || null) as any;
          m.awayTeamId = ((matchB ? getWinnerId(matchB) : '') || null) as any;
        }
      });
    }
    
    return processedMatches.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [isSimulationMode, apiMatches, simulatedDate]);

  const currentTeams = useMemo(() => {
    const raw = isSimulationMode ? TEAMS : (apiTeams.length > 0 ? apiTeams : TEAMS);
    return raw.map(t => ({
      ...t,
      name: translateTeamName(t.name)
    }));
  }, [isSimulationMode, apiTeams]);

  const currentScorers = useMemo(() => {
    return isSimulationMode ? SCORERS_MOCK : apiScorers;
  }, [isSimulationMode, apiScorers]);

  const latestOrLiveMatches = useMemo(() => {
    if (currentMatches.length === 0) return [];
    
    // 1. Is there any match currently in play?
    const liveMatches = currentMatches.filter(m => 
      !isSimulationMode && (
        ['LIVE', 'IN_PLAY', 'FIRST_HALF', 'SECOND_HALF', 'PAUSE', 'PAUSED'].includes(m.status || '') ||
        (new Date(m.date) < new Date() && !['FINISHED', 'FT', 'AWARDED'].includes(m.status || ''))
      )
    );
    if (liveMatches.length > 0) {
      const liveDates = new Set(liveMatches.map(m => new Date(m.date).getTime()));
      const simultaneousMatches = currentMatches.filter(m => 
        liveMatches.some(lm => lm.id === m.id) || 
        (m.date && liveDates.has(new Date(m.date).getTime()))
      );
      return simultaneousMatches.filter((m, index, self) =>
        self.findIndex(t => t.id === m.id) === index
      );
    }
    
    // 2. Otherwise, find the most recently started or finished match.
    const pastMatches = currentMatches.filter(m => {
      const isFinished = ['FINISHED', 'FT', 'AWARDED'].includes(m.status || '') || 
        (isSimulationMode && m.actualHomeScore !== null && m.actualHomeScore !== undefined) ||
        (!isSimulationMode && new Date(m.date) < new Date());
      return isFinished;
    });
    
    if (pastMatches.length > 0) {
      const sortedPast = [...pastMatches].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const latestDateStr = sortedPast[0].date;
      if (latestDateStr) {
        const latestTime = new Date(latestDateStr).getTime();
        return currentMatches.filter(m => m.date && new Date(m.date).getTime() === latestTime);
      }
      return [sortedPast[0]];
    }
    
    // 3. Fallback: first match
    return [currentMatches[0]];
  }, [currentMatches, isSimulationMode, apiMatches, nowTimeState]);

  const latestOrLiveMatch = useMemo(() => {
    return latestOrLiveMatches[0] || null;
  }, [latestOrLiveMatches]);

  const computedStandings = useMemo(() => {
    const groupsMap: Record<string, any[]> = {};
    currentMatches.forEach(m => {
      if (m.group && m.group.length === 1) { // Standard groups A-L
        if (!groupsMap[m.group]) groupsMap[m.group] = [];
        groupsMap[m.group].push(m);
      }
    });

    const compareDate = isSimulationMode ? new Date(simulatedDate) : new Date();

    return Object.entries(groupsMap).sort().map(([groupName, matches]) => {
      const stats: Record<string, any> = {};
      
      matches.forEach(m => {
        [m.homeTeamId, m.awayTeamId].forEach(id => {
          if (!stats[id]) {
            const team = currentTeams.find(t => t.id === id);
            stats[id] = { id, name: team?.name || id, crest: team?.flag || '🏳️', playedGames: 0, points: 0, goalDifference: 0 };
          }
        });

        if (new Date(m.date) < compareDate) {
          const hs = m.actualHomeScore !== undefined && m.actualHomeScore !== null ? m.actualHomeScore : null;
          const as = m.actualAwayScore !== undefined && m.actualAwayScore !== null ? m.actualAwayScore : null;
          if (hs !== null && as !== null) {
            stats[m.homeTeamId].playedGames++;
            stats[m.awayTeamId].playedGames++;
            stats[m.homeTeamId].goalDifference += (hs - as);
            stats[m.awayTeamId].goalDifference += (as - hs);
            if (hs > as) stats[m.homeTeamId].points += 3;
            else if (as > hs) stats[m.awayTeamId].points += 3;
            else {
              stats[m.homeTeamId].points += 1;
              stats[m.awayTeamId].points += 1;
            }
          }
        }
      });

      return {
        group: `GROUP_${groupName}`,
        table: Object.values(stats).sort((a,b) => b.points - a.points || b.goalDifference - a.goalDifference)
      };
    });
  }, [isSimulationMode, simulatedDate, currentMatches, currentTeams]);

  const [user, setUser] = useState<User | null>(null);

  interface CompetitionConfig {
    actualBestPlayerName?: string | null;
    actualBestPlayerTeam?: string | null;
    actualBestPlayerFlag?: string | null;
    actualBestGoalkeeperName?: string | null;
    actualBestGoalkeeperTeam?: string | null;
    actualBestGoalkeeperFlag?: string | null;
  }

  const [compConfigs, setCompConfigs] = useState<Record<'WC' | 'CL', CompetitionConfig>>({
    WC: {},
    CL: {}
  });

  const [adminSelectedCompetition, setAdminSelectedCompetition] = useState<'WC' | 'CL'>('WC');

  const [isAuthReady, setIsAuthReady] = useState(false);
  const [predictions, setPredictions] = useState<Prediction[]>(() => 
    currentMatches.map(m => ({ matchId: m.id, homeScore: null, awayScore: null }))
  );
  const [championPrediction, setChampionPrediction] = useState<Prediction | null>(null);
  const [runnerUpPrediction, setRunnerUpPrediction] = useState<Prediction | null>(null);
  const [thirdPlacePrediction, setThirdPlacePrediction] = useState<Prediction | null>(null);
  const [scorerPrediction, setScorerPrediction] = useState<Prediction | null>(null);
  const [bestPlayerPrediction, setBestPlayerPrediction] = useState<Prediction | null>(null);
  const [bestGoalkeeperPrediction, setBestGoalkeeperPrediction] = useState<Prediction | null>(null);
  const [localOtherExtraPoints, setLocalOtherExtraPoints] = useState<number>(0);

  // Backup references to safely revert to last clean database values on discard
  const dbPredictionsRef = useRef<Prediction[]>([]);
  const dbChampionPredictionRef = useRef<Prediction | null>(null);
  const dbRunnerUpPredictionRef = useRef<Prediction | null>(null);
  const dbThirdPlacePredictionRef = useRef<Prediction | null>(null);
  const dbScorerPredictionRef = useRef<Prediction | null>(null);
  const dbBestPlayerPredictionRef = useRef<Prediction | null>(null);
  const dbBestGoalkeeperPredictionRef = useRef<Prediction | null>(null);
  const dbOtherExtraPointsRef = useRef<number>(0);

  const [participants, setParticipants] = useState<any[]>([]);
  const [activeParticipantId, setActiveParticipantId] = useState<string | null>(null);
  const [clickedParticipants, setClickedParticipants] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem('wc_clicked_next_by_participant');
      if (stored) return JSON.parse(stored);
      
      const oldSingle = localStorage.getItem('wc_clicked_next_matchday') === 'true';
      if (oldSingle) {
        return { 'guest': true };
      }
      return {};
    } catch {
      return {};
    }
  });

  const currentViewedId = activeParticipantId || (user ? user.uid : 'guest');
  const hasClickedNextMatchday = !!clickedParticipants[currentViewedId];
  const [isAddingParticipant, setIsAddingParticipant] = useState(false);
  const [newParticipantName, setNewParticipantName] = useState('');
  const [isAvatarPickerOpen, setIsAvatarPickerOpen] = useState(false);

  // Admins state & parameters
  const [dbAdmins, setDbAdmins] = useState<any[]>([]);
  const [currentUserAdminConfig, setCurrentUserAdminConfig] = useState<any | null>(null);
  const [showSuperAdminPanel, setShowSuperAdminPanel] = useState(false);
  const [superAdminTab, setSuperAdminTab] = useState<'admins' | 'requests' | 'leagues' | 'puntos_extras' | 'api_query' | 'backups'>('admins');
  const [backups, setBackups] = useState<any[]>([]);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [isRestoringBackupId, setIsRestoringBackupId] = useState<string | null>(null);
  const [backupLabel, setBackupLabel] = useState('');

  // States for consulting backups
  const [selectedQueryBackupId, setSelectedQueryBackupId] = useState<string>('');
  const [selectedQueryLeagueId, setSelectedQueryLeagueId] = useState<string>('');
  const [selectedQueryUserId, setSelectedQueryUserId] = useState<string>('');
  const [selectedQueryMatchDate, setSelectedQueryMatchDate] = useState<string>('');
  const [livePredictionsForQueryUser, setLivePredictionsForQueryUser] = useState<any[]>([]);

  // Super Admin API Query States
  const [apiConsoleEndpoint, setApiConsoleEndpoint] = useState('competitions/WC/matches');
  const [apiConsoleLoading, setApiConsoleLoading] = useState(false);
  const [apiConsoleResult, setApiConsoleResult] = useState<any | null>(null);
  const [apiConsoleError, setApiConsoleError] = useState<string | null>(null);
  const [adminSelectedLeagueId, setAdminSelectedLeagueId] = useState<string>('');
  const [adminBestPlayer, setAdminBestPlayer] = useState<any | null>(null);
  const [adminBestGoalkeeper, setAdminBestGoalkeeper] = useState<any | null>(null);
  const [requestStatusFilter, setRequestStatusFilter] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [adminFormEmail, setAdminFormEmail] = useState('');
  const [adminFormRole, setAdminFormRole] = useState<'admin' | 'superadmin'>('admin');
  const [adminFormMaxLeagues, setAdminFormMaxLeagues] = useState<number>(1);
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [isSavingAdmin, setIsSavingAdmin] = useState(false);
  const [allRegisteredUsers, setAllRegisteredUsers] = useState<any[]>([]);
  const [allLeagues, setAllLeagues] = useState<any[]>([]);

  // Admin access request and login wizard states
  const [adminRequests, setAdminRequests] = useState<any[]>([]);
  const [adminLoginState, setAdminLoginState] = useState<string | null>(null);
  const [pendingApprovalUser, setPendingApprovalUser] = useState<any | null>(null);
  const [currentUserRequest, setCurrentUserRequest] = useState<any | null>(null);
  const [justRequestedInSession, setJustRequestedInSession] = useState<boolean>(false);
  const [isAdminConfigLoading, setIsAdminConfigLoading] = useState(true);

  // Sync admin selection when adminSelectedCompetition changes
  useEffect(() => {
    const config = compConfigs[adminSelectedCompetition];
    if (config) {
      setAdminBestPlayer(config.actualBestPlayerName ? {
        name: config.actualBestPlayerName,
        team: config.actualBestPlayerTeam || undefined,
        flag: config.actualBestPlayerFlag || undefined
      } : null);
      setAdminBestGoalkeeper(config.actualBestGoalkeeperName ? {
        name: config.actualBestGoalkeeperName,
        team: config.actualBestGoalkeeperTeam || undefined,
        flag: config.actualBestGoalkeeperFlag || undefined
      } : null);
    } else {
      setAdminBestPlayer(null);
      setAdminBestGoalkeeper(null);
    }
  }, [adminSelectedCompetition, compConfigs]);

  // State variables for editing participant and delete confirmation dialog
  const [isEditingName, setIsEditingName] = useState(false);
  const [editingNameValue, setEditingNameValue] = useState('');
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [participantToDelete, setParticipantToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeleteAdminConfirmOpen, setIsDeleteAdminConfirmOpen] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState<{ id: string; email: string } | null>(null);
  const [requestToDeny, setRequestToDeny] = useState<any | null>(null);
  const [isDenyRequestConfirmOpen, setIsDenyRequestConfirmOpen] = useState(false);
  const [requestToSuspend, setRequestToSuspend] = useState<any | null>(null);
  const [isSuspendConfirmOpen, setIsSuspendConfirmOpen] = useState(false);
  const [isDeleteLeagueConfirmOpen, setIsDeleteLeagueConfirmOpen] = useState(false);
  const [leagueToDeleteAdmin, setLeagueToDeleteAdmin] = useState<{ id: string; name: string } | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [configModalLeague, setConfigModalLeague] = useState<any | null>(null);
  const [tempConfigType, setTempConfigType] = useState<'A' | 'B'>('A');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSettingsDeleteConfirmOpen, setIsSettingsDeleteConfirmOpen] = useState(false);

  const isSuperAdmin = user ? (
    user.email?.toLowerCase() === 'melaniagonzalez@gmail.com' ||
    currentUserAdminConfig?.role === 'superadmin'
  ) : false;
  
  const isApprovedAdmin = isSuperAdmin || (currentUserAdminConfig !== null);
  
  // Synchronize dynamic app version with Firestore configurations
  useEffect(() => {
    if (!user || !isApprovedAdmin) return;
    const syncVersion = async () => {
      try {
        const metaRef = doc(db, 'configurations', 'app_meta');
        const metaDoc = await getDoc(metaRef);
        if (!metaDoc.exists() || metaDoc.data()?.currentVersion !== APP_VERSION) {
          await setDoc(metaRef, {
            currentVersion: APP_VERSION,
            updatedBy: user.email || user.uid,
            updatedAt: new Date().toISOString()
          }, { merge: true });
          console.log("Firestore app_meta currentVersion synchronized with", APP_VERSION);
        }
      } catch (err) {
        console.error("Failed to sync app_meta to Firestore:", err);
      }
    };
    syncVersion();
  }, [user, isApprovedAdmin]);
  
  // Decide if there is a restricted session active
  const isRestrictedSession = user ? (
    !isApprovedAdmin || 
    (currentUserRequest && currentUserRequest.status === 'approved' && !currentUserRequest.notified)
  ) : false;

  const maxLeaguesAllowed = isSuperAdmin ? 100 : (currentUserAdminConfig?.maxLeaguesAllowed ?? 1);

  const activeLeagueId = user ? selectedLeagueId : guestLeagueId;
  const activeLeague = useMemo(() => {
    if (user) {
      const found = leagues.find(l => l.id === selectedLeagueId);
      if (found) return found;
      // Fallback for Super Admin on any managed league
      if (isSuperAdmin && allLeagues.length > 0) {
        const adminFound = allLeagues.find((l: any) => l.id === selectedLeagueId);
        if (adminFound) return adminFound as League;
      }
      return null;
    }
    return guestLeague;
  }, [user, leagues, selectedLeagueId, guestLeague, isSuperAdmin, allLeagues]);

  // Clear news data when switching modes or when API data arrives
  useEffect(() => {
    setNewsData(null);
  }, [isSimulationMode, apiMatches]);

  // Sync Guest League Document if viewer is in Guest Spectator mode
  useEffect(() => {
    if (!user && guestLeagueId) {
      const docRef = doc(db, 'leagues', guestLeagueId);
      const unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const leagueData = { id: docSnap.id, ...docSnap.data() } as League;
          setGuestLeague(leagueData);
          addToRecentLeagues(leagueData.id, leagueData.name);
        } else {
          console.error("League not found");
          setGuestLeague(null);
          setGuestLeagueId(null);
          localStorage.removeItem('guest_league_id');
          toast.error('No se encontró ninguna quiniela con este código');
        }
      }, (error) => {
        console.error("Error subscribing to guest league doc:", error);
      });
      return () => unsubscribe();
    } else if (user) {
      setGuestLeague(null);
      setGuestLeagueId(null);
      localStorage.removeItem('guest_league_id');
    }
  }, [user, guestLeagueId]);

  // Sync Competition Data
  useEffect(() => {
    if (!isSimulationMode) {
      const compToSync = activeLeague?.competition || 'WC';
      syncCompetitionData(compToSync, false); // Fetch baseline without silent toast spam
    }
  }, [isSimulationMode, activeLeague?.competition]);

  const syncCompetitionData = async (comp: string, showToast: boolean = false, force: boolean = false) => {
    setIsSyncing(true);
    try {
      const url = force 
        ? `/api/sync/${comp}?bypassCache=true&t=${Date.now()}` 
        : `/api/sync/${comp}?t=${Date.now()}`;
      const response = await apiFetch(url);
      if (!response.ok) throw new Error('Sync failed');
      const data = await response.json();
      if (data.teams && data.matches) {
        setApiTeams(data.teams);
        setApiMatches(data.matches);
        setApiStandings(data.standings || []);
        setApiScorers(data.scorers || []);
        
        // Save fallback backup in Firestore so rate-limited requests can load it!
        if (data.matches && data.matches.length > 0) {
          try {
            await setDoc(doc(db, 'competitions', comp), {
              teams: data.teams,
              matches: data.matches,
              standings: data.standings || [],
              scorers: data.scorers || [],
              timestamp: Date.now()
            }, { merge: true });
          } catch (backupWriteError) {
            console.warn("Could not save fallback copy of competition to Firestore (possibly unsigned user or rules):", backupWriteError);
          }
        }

        if (showToast) {
          toast.success(`Datos de ${comp === 'WC' ? 'el Mundial' : 'la Champions'} sincronizados`);
        }
      }
    } catch (error) {
      console.error("Sync error, attempting Firestore backup fallback:", error);
      
      // Fallback copy loader
      try {
        const backupSnap = await getDoc(doc(db, 'competitions', comp));
        if (backupSnap.exists()) {
          const backup = backupSnap.data();
          if (backup && backup.teams && backup.matches) {
            setApiTeams(backup.teams);
            setApiMatches(backup.matches);
            setApiStandings(backup.standings || []);
            setApiScorers(backup.scorers || []);
            console.log("Restored backup copy of " + comp + " matches from Firestore");
            if (showToast) {
              toast.success(`Datos cargados desde respaldo en la nube`);
            }
            return; // stop execution, bypass original error toast
          }
        }
      } catch (backupFetchError) {
        console.error("Could not fetch fallback from Firestore:", backupFetchError);
      }

      if (showToast) {
        toast.error('Error al sincronizar datos oficiales');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleApiConsoleSubmit = async (endpointToQuery?: string) => {
    const targetEndpoint = endpointToQuery || apiConsoleEndpoint;
    if (!targetEndpoint.trim()) {
      setApiConsoleError("Por favor ingresa un endpoint válido");
      return;
    }
    setApiConsoleLoading(true);
    setApiConsoleError(null);
    setApiConsoleResult(null);
    try {
      const response = await apiFetch(`/api/admin/football-data-query?endpoint=${encodeURIComponent(targetEndpoint.trim())}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || data.error || `Error del servidor (código ${response.status})`);
      }
      setApiConsoleResult(data);
    } catch (e: any) {
      console.error("API Console query failed:", e);
      setApiConsoleError(e.message || "Error al realizar la consulta");
    } finally {
      setApiConsoleLoading(false);
    }
  };

  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [hasShownCongratsThisLoad, setHasShownCongratsThisLoad] = useState(false);
  const [showCongratsPopup, setShowCongratsPopup] = useState(false);
  const [newsData, setNewsData] = useState<any>(null);
  const [loadingNews, setLoadingNews] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isPredictionsLoading, setIsPredictionsLoading] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<(() => void) | null>(null);
  const [isUnsavedChangesModalOpen, setIsUnsavedChangesModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('leaderboard');
  const [animStep, setAnimStep] = useState(0);
  const [isAnimPlaying, setIsAnimPlaying] = useState(false);
  const [animSpeed, setAnimSpeed] = useState(1200);
  const [predictionsEditMode, setPredictionsEditMode] = useState(false);
  const [predictionsReadOnly, setPredictionsReadOnly] = useState(false);

  // PIN Verification for Common User Editing
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [pinModalTargetId, setPinModalTargetId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [unlockedParticipants, setUnlockedParticipants] = useState<Record<string, boolean>>({});
  const [isSaveWarningOpen, setIsSaveWarningOpen] = useState(false);

  // Code Editing for admin/user
  const [isEditingCode, setIsEditingCode] = useState(false);
  const [editingCodeValue, setEditingCodeValue] = useState('');
  const [editingCodeTargetId, setEditingCodeTargetId] = useState<string | null>(null);

  // New Profile Edit Popup Modal States
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [modalProfileName, setModalProfileName] = useState('');
  const [modalProfileCode, setModalProfileCode] = useState('');
  const [selectedMatchDetails, setSelectedMatchDetails] = useState<Match | null>(null);
  const [matchModalSearch, setMatchModalSearch] = useState('');

  // Version checker to solve client side caching & ensure they run the latest layout
  const [newVersionAvailable, setNewVersionAvailable] = useState(false);

  // PGSimple Contact Modal States
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactLoading, setContactLoading] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [contactErrorMsg, setContactErrorMsg] = useState('');

  const apiFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const currentVersion = APP_VERSION;
    const isDev = (import.meta as any).env.DEV || 
                  window.location.hostname === 'localhost' || 
                  window.location.hostname.includes('ais-dev');

    const headers = new Headers(init?.headers);
    headers.set('Cache-Control', 'no-cache');
    headers.set('Pragma', 'no-cache');
    headers.set('Expires', '0');

    if (!isDev) {
      headers.set('X-App-Version', currentVersion);
    }

    let attempts = 0;
    const maxAttempts = 3;
    while (attempts < maxAttempts) {
      try {
        const response = await fetch(input, {
          ...init,
          headers
        });

        if (!isDev && response.status === 426) {
          setNewVersionAvailable(true);
        } else if (!isDev) {
          try {
            const cloned = response.clone();
            const json = await cloned.json();
            if (json && (json.error === 'outdated_version' || json.updateRequired)) {
              setNewVersionAvailable(true);
            }
          } catch (_) {}
        }

        return response;
      } catch (err) {
        attempts++;
        if (attempts >= maxAttempts) {
          throw err;
        }
        await new Promise(resolve => setTimeout(resolve, attempts * 500));
      }
    }
    throw new Error('Fetch failed after retries');
  };

  useEffect(() => {
    let intervalId: any;
    const currentClientVersion = APP_VERSION as string;

    // Disable checking and popups during local development or AI Studio simulation to avoid interrupting coding edits
    const isDev = (import.meta as any).env.DEV || 
                  window.location.hostname === 'localhost' || 
                  window.location.hostname.includes('ais-dev');

    const checkVersion = async () => {
      if (isDev) return;
      try {
        const res = await fetch('/api/version');
        if (res.ok) {
          const data = await res.json();
          if (data && data.version) {
            // Mark a new version as available if the deployed server version differs from this active bundle's version
            if (currentClientVersion !== 'dev' && data.version !== 'dev' && currentClientVersion !== data.version) {
              setNewVersionAvailable(true);
            }
          }
        }
      } catch (err) {
        console.warn("Version check failed:", err);
      }
    };

    if (!isDev) {
      checkVersion();
      intervalId = setInterval(checkVersion, 1000 * 60 * 1); // check every 1 minute

      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          checkVersion();
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);

      return () => {
        clearInterval(intervalId);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }
  }, []);

  const canEditActive = !!(user || (activeParticipantId && unlockedParticipants[activeParticipantId]));

  // Reset navigation and edit states when entering or leaving a pool
  useEffect(() => {
    setActiveTab('leaderboard');
    setPredictionsEditMode(false);
    setActiveParticipantId(null);
    setPredictionsReadOnly(false);
  }, [activeLeagueId]);

  // Scroll to top of the viewport when changing tabs or active participant profile
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    if (document.body) {
      document.body.scrollTop = 0;
    }
  }, [activeTab, activeParticipantId]);

  // Whenever the user goes into predictions viewing/editing mode (or adding a participant), do NOT force-default to 'PTS Extra'.
  // Let them start in Jornada 1 (or whatever current matchday is selected).
  useEffect(() => {
    // Left empty or removed to respect user's requested navigation order starting at Jornada 1
  }, [predictionsEditMode]);

  const [predictionsStats, setPredictionsStats] = useState<Record<string, { filled: number; total: number }>>({});
  const [participantsPredictions, setParticipantsPredictions] = useState<Record<string, Prediction[]>>({});
  
  const isCalculatingLeaderboard = useMemo(() => {
    return participants.length > 0 && participants.some(p => participantsPredictions[p.uid] === undefined);
  }, [participants, participantsPredictions]);
  const predictionListenersRef = useRef<Record<string, () => void>>({});

  // Clean up all dynamic participant prediction listeners on unmount to prevent Firestore read quota leaks/orphaned listeners
  useEffect(() => {
    return () => {
      Object.keys(predictionListenersRef.current).forEach(uid => {
        try {
          if (typeof predictionListenersRef.current[uid] === 'function') {
            predictionListenersRef.current[uid]();
          }
        } catch (e) {
          console.error("Error cleaning up dynamic participant prediction listener on unmount:", e);
        }
      });
      predictionListenersRef.current = {};
    };
  }, []);

  const [isCreatingLeague, setIsCreatingLeague] = useState(false);
  const [newLeagueCompetition, setNewLeagueCompetition] = useState<'WC' | 'CL'>('WC');
  const [newLeagueName, setNewLeagueName] = useState('');
  const [leagueInvites, setLeagueInvites] = useState<Record<string, string>>({});
  const [leagueLeaderboards, setLeagueLeaderboards] = useState<Record<string, any[]>>({});

  useEffect(() => {
    if (user) {
      const q = query(collection(db, 'leagues'), where('memberUids', 'array-contains', user.uid));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const leaguesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as League));
        setLeagues(leaguesData);
      }, (error) => {
        handleFirebaseError("quinielas locales", error);
      });
      return () => unsubscribe();
    }
  }, [user]);

  // Load configurations for competitions (puntos extras)
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'configurations'), (snapshot) => {
      const newConfigs: Record<string, CompetitionConfig> = { WC: {}, CL: {} };
      snapshot.docs.forEach(doc => {
        newConfigs[doc.id] = doc.data() as CompetitionConfig;
      });
      setCompConfigs({
        WC: newConfigs.WC || {},
        CL: newConfigs.CL || {}
      });
    }, (error) => {
      handleFirebaseError("configuración de puntos", error);
    });
    return () => unsubscribe();
  }, []);

  // Load ALL leagues for the Super Admin
  useEffect(() => {
    if (user && isSuperAdmin && showSuperAdminPanel) {
      const unsubscribe = onSnapshot(collection(db, 'leagues'), (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setAllLeagues(list);
      }, (error) => {
        handleFirebaseError("todas las quinielas", error);
      });
      return () => unsubscribe();
    }
  }, [user, isSuperAdmin, showSuperAdminPanel]);

  // Load ALL user profiles for the Super Admin
  useEffect(() => {
    if (user && isSuperAdmin && showSuperAdminPanel) {
      const unsubscribe = onSnapshot(collection(db, 'users'), (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setAllRegisteredUsers(list);
      }, (error) => {
        handleFirebaseError("todos los perfiles de usuario", error);
      });
      return () => unsubscribe();
    }
  }, [user, isSuperAdmin, showSuperAdminPanel]);

  // Load ALL backups for the Super Admin
  useEffect(() => {
    if (user && isSuperAdmin && showSuperAdminPanel) {
      const unsubscribe = onSnapshot(collection(db, 'backups'), (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        // Sort by createdAt descending
        list.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setBackups(list);
      }, (error) => {
        handleFirebaseError("backups de seguridad", error);
      });
      return () => unsubscribe();
    }
  }, [user, isSuperAdmin, showSuperAdminPanel]);

  // Load real-time live predictions of the selected query user for backup consultation
  useEffect(() => {
    if (user && isSuperAdmin && selectedQueryUserId) {
      const unsubscribe = onSnapshot(collection(db, 'users', selectedQueryUserId, 'predictions'), (snapshot) => {
        const list = snapshot.docs.map(doc => ({ matchId: doc.id, ...doc.data() }));
        setLivePredictionsForQueryUser(list);
      }, (error) => {
        console.error("Error al cargar predicciones reales del usuario de consulta:", error);
      });
      return () => unsubscribe();
    } else {
      setLivePredictionsForQueryUser([]);
    }
  }, [user, isSuperAdmin, selectedQueryUserId]);

  // Load ALL admin requests for the Super Admin
  useEffect(() => {
    if (user && isSuperAdmin) {
      const unsubscribe = onSnapshot(collection(db, 'adminRequests'), (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setAdminRequests(list);
      }, (error) => {
        handleFirebaseError("solicitudes de administración", error);
      });
      return () => unsubscribe();
    }
  }, [user, isSuperAdmin]);

  // Fetch and manage all authorized admins
  useEffect(() => {
    if (user) {
      if (isSuperAdmin) {
        const unsubscribe = onSnapshot(collection(db, 'admins'), async (snapshot) => {
          const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
          
          // Perform automatic clean up of older seeded placeholders if any exist
          const dummyIds = ['admin_quiniela_com', 'administrador_quiniela_com'];
          let hasDummy = false;
          for (const docObj of snapshot.docs) {
            if (dummyIds.includes(docObj.id) || docObj.id.startsWith('admin_') || docObj.id.startsWith('administrador_')) {
              hasDummy = true;
              try {
                await deleteDoc(doc(db, 'admins', docObj.id));
              } catch (e) {
                console.error("Clean up error:", e);
              }
            }
          }

          if (hasDummy) {
            // Let the next snapshot handle the updated list cleanly
            return;
          }

          const filteredList = list.filter(adm => adm.email !== 'admin@quiniela.com' && adm.email !== 'administrador@quiniela.com');

          if (filteredList.length === 0) {
            console.log("Seeding default admins...");
            const initialAdmins = [
              { email: 'melaniagonzalez@gmail.com', role: 'superadmin', maxLeaguesAllowed: 10 }
            ];
            const batch = writeBatch(db);
            initialAdmins.forEach(adm => {
              const docId = adm.email.toLowerCase().trim();
              batch.set(doc(db, 'admins', docId), adm);
            });
            try {
              await batch.commit();
            } catch (err) {
              console.error("Error seeding initial admins:", err);
            }
          } else {
            setDbAdmins(filteredList);
            // Sync with dynamic admin emails array
            filteredList.forEach(adm => {
              const lowerEmail = adm.email.toLowerCase();
              if (!DYNAMIC_ADMIN_EMAILS.includes(lowerEmail)) {
                DYNAMIC_ADMIN_EMAILS.push(lowerEmail);
              }
            });
          }
        }, (error) => {
          handleFirebaseError("lista de administradores", error);
        });
        return () => unsubscribe();
      }
    }
  }, [user, isSuperAdmin]);

  // Fetch the current user admin permissions config and real-time request status
  useEffect(() => {
    if (user && user.email) {
      setIsAdminConfigLoading(true);
      const sanitizedId = user.email.toLowerCase().trim();
      const unsubscribeAdmin = onSnapshot(doc(db, 'admins', sanitizedId), (docSnap) => {
        if (docSnap.exists()) {
          const val = docSnap.data();
          setCurrentUserAdminConfig(val);
          const lowerEmail = user.email.toLowerCase();
          if (!DYNAMIC_ADMIN_EMAILS.includes(lowerEmail)) {
            DYNAMIC_ADMIN_EMAILS.push(lowerEmail);
          }
        } else {
          if (isAdminEmail(user.email)) {
            setCurrentUserAdminConfig({
              email: user.email,
              role: user.email === 'melaniagonzalez@gmail.com' ? 'superadmin' : 'admin',
              maxLeaguesAllowed: user.email === 'melaniagonzalez@gmail.com' ? 10 : 1
            });
          } else {
            setCurrentUserAdminConfig(null);
          }
        }
        setIsAdminConfigLoading(false);
      }, (error) => {
        handleFirebaseError("permisos de administrador del usuario", error);
        setIsAdminConfigLoading(false);
        if (isAdminEmail(user.email)) {
          setCurrentUserAdminConfig({
            email: user.email,
            role: user.email === 'melaniagonzalez@gmail.com' ? 'superadmin' : 'admin',
            maxLeaguesAllowed: user.email === 'melaniagonzalez@gmail.com' ? 10 : 1
          });
        } else {
          setCurrentUserAdminConfig(null);
        }
      });

      // Real-time request subscription
      const unsubscribeRequest = onSnapshot(doc(db, 'adminRequests', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          setCurrentUserRequest(docSnap.data());
        } else {
          setCurrentUserRequest(null);
        }
      }, (error) => {
        handleFirebaseError("actualización de solicitudes de admin", error);
        setCurrentUserRequest(null);
      });

      return () => {
        unsubscribeAdmin();
        unsubscribeRequest();
      };
    } else {
      setCurrentUserAdminConfig(null);
      setCurrentUserRequest(null);
      setIsAdminConfigLoading(false);
    }
  }, [user]);

  // If a league is selected, exit from the Super Admin Panel
  useEffect(() => {
    if (selectedLeagueId) {
      setShowSuperAdminPanel(false);
    }
  }, [selectedLeagueId]);

  // Sincronizar participantes de la quiniela seleccionada
  useEffect(() => {
    if (!activeLeagueId) {
      setParticipants([]);
      setActiveParticipantId(null);
      return;
    }

    const q = query(
      collection(db, 'users'),
      where('leagueId', '==', activeLeagueId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => {
        const data = d.data() as any;
        if (!data.accessCode) {
          const generatedCode = Math.floor(10000 + Math.random() * 90000).toString();
          data.accessCode = generatedCode;
          updateDoc(doc(db, 'users', data.uid), {
            accessCode: generatedCode
          }).catch(err => console.error("Error auto-generating accessCode for", data.uid, err));
        }
        return data;
      });
      // Ordenar por totalPoints descendente para que actúe como leaderboard
      const sorted = list.sort((a: any, b: any) => (b.totalPoints || 0) - (a.totalPoints || 0));
      setParticipants(sorted);
      
      // Auto-seleccionar el primer participante si ninguno está seleccionado
      if (sorted.length > 0) {
        setActiveParticipantId(prev => {
          if (prev && sorted.some((p: any) => p.uid === prev)) {
            return prev;
          }
          return sorted[0].uid;
        });
      } else {
        setActiveParticipantId(null);
      }
    }, (error) => {
      handleFirebaseError("participantes de la quiniela", error);
    });

    return () => unsubscribe();
  }, [activeLeagueId]);

  const [guestInputCode, setGuestInputCode] = useState('');

  const handleJoinAsGuest = async () => {
    const code = guestInputCode.trim().toUpperCase();
    if (!code) {
      toast.error('Por favor ingresa un código de quiniela');
      return;
    }
    
    const loadingToast = toast.loading('Buscando quiniela...');
    try {
      const docRef = doc(db, 'leagues', code);
      const docSnap = await getDoc(docRef);
      toast.dismiss(loadingToast);
      if (docSnap.exists()) {
        const leagueData = { id: docSnap.id, ...docSnap.data() } as League;
        setGuestLeague(leagueData);
        setGuestLeagueId(code);
        localStorage.setItem('guest_league_id', code);
        addToRecentLeagues(code, leagueData.name);
        toast.success(`Quiniela "${leagueData.name}" cargada correctamente`);
      } else {
        toast.error('No se encontró ninguna quiniela con este código');
      }
    } catch (error) {
      toast.dismiss(loadingToast);
      console.error("Error joining as guest:", error);
      toast.error('Error al unirse a la quiniela');
    }
  };

  // Admin Management Handlers
  const handleSaveAdmin = async (e: any) => {
    e.preventDefault();
    if (!adminFormEmail.trim()) {
      toast.error('El correo electrónico es obligatorio');
      return;
    }
    const emailLower = adminFormEmail.trim().toLowerCase();
    
    setIsSavingAdmin(true);
    const docId = emailLower;
    
    try {
      await setDoc(doc(db, 'admins', docId), {
        email: emailLower,
        role: adminFormRole,
        maxLeaguesAllowed: Number(adminFormMaxLeagues) || 1
      }, { merge: true });
      
      toast.success(editingAdminId ? 'Administrador actualizado' : 'Administrador autorizado');
      setAdminFormEmail('');
      setAdminFormRole('admin');
      setAdminFormMaxLeagues(1);
      setEditingAdminId(null);
    } catch (error) {
      console.error("Error saving admin:", error);
      toast.error('No se pudo guardar el administrador. Revisa tus permisos.');
    } finally {
      setIsSavingAdmin(false);
    }
  };

  const handleEditAdminClick = (admin: any) => {
    setEditingAdminId(admin.id);
    setAdminFormEmail(admin.email);
    setAdminFormRole(admin.role);
    setAdminFormMaxLeagues(admin.maxLeaguesAllowed || 1);
  };

  // Approval and Status Management Handlers for Admin Requests
  const handleUpdateUserRequestStatus = async (request: any, newStatus: 'approved' | 'rejected' | 'pending', skipConfirm = false) => {
    const requestUid = request.id || request.uid;
    if (!requestUid) {
      toast.error("No se pudo identificar el identificador único del usuario");
      return;
    }

    // Safety check confirmations
    if (!skipConfirm) {
      if (newStatus === 'rejected') {
        setRequestToDeny(request);
        setIsDenyRequestConfirmOpen(true);
        return;
      } else if (newStatus === 'pending' && request.status === 'approved') {
        setRequestToSuspend(request);
        setIsSuspendConfirmOpen(true);
        return;
      }
    }

    try {
      const emailLower = request.email.trim().toLowerCase();
      const docId = emailLower;

      // Update adminRequests status
      await updateDoc(doc(db, 'adminRequests', requestUid), {
        status: newStatus,
        notified: newStatus === 'rejected' ? true : false
      });

      // Maintain admins collection sync
      if (newStatus === 'approved') {
        await setDoc(doc(db, 'admins', docId), {
          email: emailLower,
          role: 'admin',
          maxLeaguesAllowed: 1
        }, { merge: true });
      } else {
        try {
          await deleteDoc(doc(db, 'admins', docId));
        } catch (e) {
          // ignore if doesn't exist
        }
      }

      // Maintain users collection sync
      const isUserAdmin = newStatus === 'approved';
      const userAdminRole = newStatus === 'approved' ? 'admin' : 'none';

      try {
        await updateDoc(doc(db, 'users', requestUid), {
          isAdmin: isUserAdmin,
          adminRequestStatus: newStatus,
          adminRole: userAdminRole
        });
      } catch (err) {
        await setDoc(doc(db, 'users', requestUid), {
          uid: requestUid,
          displayName: request.displayName || 'Administrador',
          email: emailLower,
          searchName: (request.displayName || 'Administrador').toLowerCase(),
          searchEmail: emailLower,
          photoURL: request.photoURL || '',
          isAdmin: isUserAdmin,
          adminRequestStatus: newStatus,
          adminRole: userAdminRole
        }, { merge: true });
      }

      toast.success(`Solicitud de ${request.email} cambiada a ${
        newStatus === 'approved' ? 'APROBADA' : newStatus === 'rejected' ? 'RECHAZADA' : 'PENDIENTE'
      } con éxito.`);
    } catch (error) {
      console.error("Error updating user request status:", error);
      toast.error("No se pudo actualizar el estado de la solicitud");
    }
  };

  const handleApproveRequest = async (request: any) => {
    await handleUpdateUserRequestStatus(request, 'approved');
  };

  const handleRejectRequest = async (request: any) => {
    await handleUpdateUserRequestStatus(request, 'rejected');
  };

  const handleDeleteAdminClick = (adminId: string, adminEmail: string) => {
    if (adminEmail === 'melaniagonzalez@gmail.com') {
      toast.error('No puedes revocar los permisos al Súper Administrador primario');
      return;
    }
    setAdminToDelete({ id: adminId, email: adminEmail });
    setIsDeleteAdminConfirmOpen(true);
  };

  const handleConfirmDeleteAdmin = async () => {
    if (!adminToDelete) return;
    const { id: adminId, email: adminEmail } = adminToDelete;
    
    try {
      // 1. Delete admin doc
      await deleteDoc(doc(db, 'admins', adminId));
      
      // 2. Find request by email in adminRequests and set status to 'rejected'
      const matchedRequest = adminRequests.find(
        r => r.email?.trim().toLowerCase() === adminEmail.trim().toLowerCase()
      );
      
      if (matchedRequest) {
        await updateDoc(doc(db, 'adminRequests', matchedRequest.id), {
          status: 'rejected',
          notified: true
        });

        // Also update corresponding user profile so metadata matches
        try {
          await updateDoc(doc(db, 'users', matchedRequest.id), {
            isAdmin: false,
            adminRequestStatus: 'rejected',
            adminRole: 'none'
          });
        } catch (e) {
          // ignore if user profile doesn't exist
        }
      } else {
        // If they did not have a request document (e.g. they were added directly by super admin input)
        // Let's see if we can find them in allRegisteredUsers
        const matchedUser = allRegisteredUsers.find(
          u => u.email?.trim().toLowerCase() === adminEmail.trim().toLowerCase()
        );
        if (matchedUser) {
          try {
            await setDoc(doc(db, 'adminRequests', matchedUser.uid), {
              uid: matchedUser.uid,
              displayName: matchedUser.displayName || 'Administrador',
              email: adminEmail.trim().toLowerCase(),
              status: 'rejected',
              notified: true,
              createdAt: Date.now()
            }, { merge: true });

            await updateDoc(doc(db, 'users', matchedUser.uid), {
              isAdmin: false,
              adminRequestStatus: 'rejected',
              adminRole: 'none'
            });
          } catch (e) {
            // ignore if errors occur
          }
        }
      }

      toast.success(`Administrador ${adminEmail} removido. Su solicitud de acceso es ahora 'Rechazada/Denegada'`);
      
      if (editingAdminId === adminId) {
        setEditingAdminId(null);
        setAdminFormEmail('');
        setAdminFormRole('admin');
        setAdminFormMaxLeagues(1);
      }
    } catch (error) {
      console.error("Error deleting admin:", error);
      toast.error('No se pudo eliminar el administrador');
    } finally {
      setIsDeleteAdminConfirmOpen(false);
      setAdminToDelete(null);
    }
  };

  const handleConfirmDeleteLeagueAdmin = async () => {
    if (!leagueToDeleteAdmin) return;
    try {
      await deleteDoc(doc(db, 'leagues', leagueToDeleteAdmin.id));
      toast.success(`La quiniela "${leagueToDeleteAdmin.name}" fue eliminada correctamente`);
    } catch (error) {
      console.error("Error deleting league:", error);
      toast.error('No se pudo eliminar la quiniela');
    } finally {
      setIsDeleteLeagueConfirmOpen(false);
      setLeagueToDeleteAdmin(null);
    }
  };

  const handleSaveLeagueConfig = async () => {
    if (!configModalLeague) return;
    setIsSavingConfig(true);
    try {
      await updateDoc(doc(db, 'leagues', configModalLeague.id), {
        configType: tempConfigType
      });
      toast.success(`Configuración actualizada a la Opción ${tempConfigType} para la quiniela "${configModalLeague.name}"`);
      setIsConfigModalOpen(false);
      setConfigModalLeague(null);
    } catch (error) {
      console.error("Error al actualizar la configuración de la quiniela:", error);
      handleFirestoreError(error, OperationType.UPDATE, `leagues/${configModalLeague.id}`);
    } finally {
      setIsSavingConfig(false);
    }
  };

  const getLeaguesCreatedCount = (email: string) => {
    const matchedUser = allRegisteredUsers.find(
      u => u.email?.toLowerCase() === email.toLowerCase()
    );
    if (!matchedUser) return 0;
    return allLeagues.filter(l => l.creatorId === matchedUser.uid).length;
  };

  const handleGoBack = () => {
    if (predictionsEditMode || isAddingParticipant || activeTab !== 'leaderboard') {
      setPredictionsEditMode(false);
      setIsAddingParticipant(false);
      setActiveTab('leaderboard');
      setPredictionsReadOnly(false);
      return;
    }
    if (user) {
      setSelectedLeagueId(null);
    } else {
      setGuestLeagueId(null);
      setGuestLeague(null);
      localStorage.removeItem('guest_league_id');
    }
  };

  const handleCreateLeague = async () => {
    if (!user) return;
    if (!newLeagueName.trim()) {
      toast.error('El nombre de la liga es obligatorio');
      return;
    }
    if (newLeagueName.length > 10) {
      toast.error('El nombre de la liga no puede tener más de 10 caracteres');
      return;
    }

    if (newLeagueCompetition === 'CL') {
      toast.error('La creación de quinielas para la Champions League está deshabilitada temporalmente porque la temporada ya terminó.');
      return;
    }

    const userLeagues = leagues.filter(l => l.creatorId === user.uid);
    if (userLeagues.length >= maxLeaguesAllowed) {
      toast.error(`Solo tienes permiso para crear hasta ${maxLeaguesAllowed} quinielas`);
      return;
    }

    try {
      // Generate a unique 5-character alphanumeric ID (uppercase A-Z and 0-9)
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let uniqueId = '';
      let isUnique = false;
      let checkAttempts = 0;

      while (!isUnique && checkAttempts < 10) {
        let tempId = '';
        for (let i = 0; i < 5; i++) {
          tempId += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        
        // Verify uniqueness
        const checkDoc = await getDoc(doc(db, 'leagues', tempId));
        if (!checkDoc.exists()) {
          uniqueId = tempId;
          isUnique = true;
        }
        checkAttempts++;
      }

      // Fallback in the extremely unlikely event of multiple collisions
      if (!uniqueId) {
        uniqueId = Math.random().toString(36).substring(2, 7).toUpperCase();
      }

      const leagueRef = doc(db, 'leagues', uniqueId);
      await setDoc(leagueRef, {
        name: newLeagueName,
        creatorId: user.uid,
        creatorName: user.displayName || 'Usuario',
        memberUids: [user.uid],
        createdAt: new Date().toISOString(),
        isPrivate: true,
        competition: newLeagueCompetition
      });

      setNewLeagueName('');
      setNewLeagueCompetition('WC');
      setIsCreatingLeague(false);
      setSelectedLeagueId(uniqueId);
      toast.success('Quiniela creada correctamente');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'leagues');
    }
  };

  const inviteToLeague = async (leagueId: string) => {
    const inviteEmail = leagueInvites[leagueId];
    if (!inviteEmail) return;

    toast.loading('Invitando...');
    // Real implementation would need a user search, but for now we'll simulate or wait for proper member management
    // In a real app, you might send an email or check if user exists.
    // Here we'll just show info how to share the league ID.
    toast.dismiss();
    toast.info(`Para invitar, comparte el ID de la liga: ${leagueId}`);
  };

  const joinLeagueById = async (id: string) => {
    if (!user) return;
    try {
      const leagueRef = doc(db, 'leagues', id);
      await updateDoc(leagueRef, {
        memberUids: arrayUnion(user.uid)
      });
      setSelectedLeagueId(id);
      toast.success('Te has unido a la quiniela');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'leagues');
    }
  };

  const leaveLeague = async (leagueId: string) => {
    if (!user) return;
    try {
      const leagueRef = doc(db, 'leagues', leagueId);
      await updateDoc(leagueRef, {
        memberUids: arrayRemove(user.uid)
      });
      toast.success('Has salido de la quiniela');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'leagues');
    }
  };

  const deleteLeague = async (leagueId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'leagues', leagueId));
      toast.success('Quiniela eliminada');
      setSelectedLeagueId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'leagues');
    }
  };

  const [isSavingExtraPoints, setIsSavingExtraPoints] = useState(false);

  const handleSaveAdminExtraPoints = async () => {
    if (!user || !isSuperAdmin) {
      toast.error('No tienes permisos de súper administrador para realizar esta acción');
      return;
    }

    setIsSavingExtraPoints(true);
    const toastId = toast.loading('Guardando configuración de puntos extras...');
    try {
      const configRef = doc(db, 'configurations', adminSelectedCompetition);
      await setDoc(configRef, {
        actualBestPlayerName: adminBestPlayer?.name || null,
        actualBestPlayerTeam: adminBestPlayer?.team || null,
        actualBestPlayerFlag: adminBestPlayer?.flag || null,
        actualBestGoalkeeperName: adminBestGoalkeeper?.name || null,
        actualBestGoalkeeperTeam: adminBestGoalkeeper?.team || null,
        actualBestGoalkeeperFlag: adminBestGoalkeeper?.flag || null
      });

      toast.success('Configuración de puntos extras guardada exitosamente.', { id: toastId });
    } catch (error) {
      console.error('Error al guardar puntos extras:', error);
      toast.error('Error al guardar la configuración de puntos extras.', { id: toastId });
    } finally {
      setIsSavingExtraPoints(false);
    }
  };

  const runInChunks = async <T, R>(
    items: T[],
    chunkSize: number,
    fn: (item: T) => Promise<R>
  ): Promise<R[]> => {
    const results: R[] = [];
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      const chunkResults = await Promise.all(chunk.map(fn));
      results.push(...chunkResults);
    }
    return results;
  };

  const handleCreateBackup = async () => {
    if (!user || !isSuperAdmin) {
      toast.error('No tienes permisos de súper administrador para realizar esta acción');
      return;
    }

    setIsCreatingBackup(true);
    const toastId = toast.loading('Creando copia de seguridad, obteniendo datos...');
    try {
      // 1. Check existing backups in DB and manage limit of 20
      const backupsSnap = await getDocs(collection(db, 'backups'));
      const dbBackups = backupsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
      
      if (dbBackups.length >= 20) {
        // Sort ascending by createdAt to delete the oldest
        dbBackups.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        const oldest = dbBackups[0];
        await deleteDoc(doc(db, 'backups', oldest.id));
        toast.info(`Límite de 20 backups alcanzado. Se eliminó el backup más antiguo: "${oldest.label}"`);
      }

      // 2. Fetch users
      const usersSnap = await getDocs(collection(db, 'users'));
      const usersData = usersSnap.docs.map(d => {
        const data = d.data();
        const cleaned: any = { id: d.id };
        Object.keys(data).forEach(key => {
          if (data[key] !== null && data[key] !== undefined && data[key] !== '') {
            cleaned[key] = data[key];
          }
        });
        return cleaned;
      });

      // 3. Fetch predictions for all users in parallel chunks
      const predictionsData: any[] = [];
      await runInChunks(usersSnap.docs, 15, async (uDoc) => {
        const predsSnap = await getDocs(collection(db, 'users', uDoc.id, 'predictions'));
        predsSnap.forEach(pDoc => {
          const data = pDoc.data();
          const matchId = pDoc.id;

          // Determine if there is actual prediction data
          let hasData = false;
          const ignoreKeys = ['appVersion', 'updatedAt', 'userId', 'matchId', 'uid'];
          
          Object.keys(data).forEach(key => {
            if (!ignoreKeys.includes(key)) {
              const val = data[key];
              if (val !== null && val !== undefined && val !== '') {
                hasData = true;
              }
            }
          });

          if (!hasData) return; // Skip entirely empty prediction documents to optimize size

          // Build cleaned copy of prediction to save additional space
          const cleaned: any = {
            userId: uDoc.id,
            matchId: matchId
          };

          Object.keys(data).forEach(key => {
            if (data[key] !== null && data[key] !== undefined && data[key] !== '') {
              cleaned[key] = data[key];
            }
          });

          predictionsData.push(cleaned);
        });
      });

      // 4. Fetch leagues
      const leaguesSnap = await getDocs(collection(db, 'leagues'));
      const leaguesData = leaguesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 5. Fetch configurations
      const configsSnap = await getDocs(collection(db, 'configurations'));
      const configsData = configsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 6. Create the backup document in Firestore
      const labelText = backupLabel.trim() || `Copia de seguridad - ${new Date().toLocaleString('es-ES')}`;
      const newBackupRef = doc(collection(db, 'backups'));
      await setDoc(newBackupRef, {
        createdAt: new Date().toISOString(),
        label: labelText,
        snapshot: {
          users: usersData,
          predictions: predictionsData,
          leagues: leaguesData,
          configurations: configsData
        }
      });

      setBackupLabel('');
      toast.success('¡Copia de seguridad creada exitosamente!', { id: toastId });
    } catch (error: any) {
      console.error('Error al crear backup:', error);
      toast.error('Error al crear la copia de seguridad: ' + error.message, { id: toastId });
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const handleDownloadExcelBackup = (backup: any) => {
    try {
      const snapshot = backup.snapshot || {};
      
      // 1. Format Users Data
      const users = snapshot.users || [];
      const formattedUsers = users.map((u: any) => ({
        "ID Usuario": u.id || u.uid || "",
        "Nombre": u.displayName || u.name || "Anónimo",
        "Email": u.email || "",
        "Puntos Totales": u.totalPoints ?? 0,
        "Resultados Exactos (Goles)": u.correctResults ?? 0,
        "Ganadores Exactos (1X2)": u.correctWinners ?? 0,
        "Puntos de Bonos/Extras": u.extraPoints ?? 0,
        "Otros Pts Extras (Config B)": u.otherExtraPoints ?? 0,
        "Última Actualización": u.lastUpdatedAt || "",
        "Administrador": u.isAdmin ? "SÍ" : "NO",
        "Super Admin": u.isSuperAdmin ? "SÍ" : "NO"
      }));

      // 2. Format Predictions Data
      const predictions = snapshot.predictions || [];
      const userMap = new Map(users.map((u: any) => [u.id || u.uid, u.displayName || u.name || "Anónimo"]));
      const formattedPredictions = predictions.map((p: any) => ({
        "ID Usuario": p.userId || "",
        "Nombre Usuario": userMap.get(p.userId) || "Desconocido",
        "ID Partido": p.matchId || "",
        "Goles Local": p.homeScore ?? "",
        "Goles Visitante": p.awayScore ?? ""
      }));

      // 3. Format Leagues Data
      const leagues = snapshot.leagues || [];
      const formattedLeagues = leagues.map((l: any) => ({
        "ID Quiniela": l.id || "",
        "Nombre de Quiniela": l.name || "",
        "Competición": l.competition || "world_cup_2026",
        "ID Creador": l.creatorUid || "",
        "Código de Acceso": l.code || "",
        "Configuración": l.configType || "A",
        "Fecha Creación": l.createdAt || "",
        "Cant. Participantes": l.memberUids?.length || 0,
        "Participantes (IDs)": l.memberUids ? l.memberUids.join(", ") : ""
      }));

      // 4. Format Configurations Data
      const configurations = snapshot.configurations || [];
      const formattedConfigurations = configurations.map((c: any) => {
        const { id, ...rest } = c;
        return {
          "Clave / ID Config": id || "",
          "Detalles JSON": JSON.stringify(rest)
        };
      });

      // Create workbook
      const wb = XLSX.utils.book_new();

      // Create sheets from json arrays
      const wsUsers = XLSX.utils.json_to_sheet(formattedUsers);
      const wsPredictions = XLSX.utils.json_to_sheet(formattedPredictions);
      const wsLeagues = XLSX.utils.json_to_sheet(formattedLeagues);
      const wsConfigs = XLSX.utils.json_to_sheet(formattedConfigurations);

      // Append sheets to workbook
      XLSX.utils.book_append_sheet(wb, wsUsers, "Usuarios");
      XLSX.utils.book_append_sheet(wb, wsPredictions, "Pronosticos");
      XLSX.utils.book_append_sheet(wb, wsLeagues, "Quinielas");
      XLSX.utils.book_append_sheet(wb, wsConfigs, "Configuraciones");

      // Write file
      const safeLabel = backup.label.replace(/[^a-zA-Z0-9]/g, "_");
      const filename = `backup_excel_${safeLabel}_${backup.id || Date.now()}.xlsx`;
      XLSX.writeFile(wb, filename);

      toast.success("¡Backup exportado a Excel (.xlsx) exitosamente!");
    } catch (error: any) {
      console.error("Error exporting to Excel:", error);
      toast.error("Error al exportar a Excel: " + error.message);
    }
  };

  const handleRestoreBackup = async (backupDoc: any) => {
    if (!user || !isSuperAdmin) {
      toast.error('No tienes permisos de súper administrador para realizar esta acción');
      return;
    }

    const confirmRestore = window.confirm(`ATENCIÓN: ¿Estás totalmente seguro de que deseas restaurar el backup "${backupDoc.label}"?\n\nEsta acción eliminará y reemplazará TODAS las predicciones, usuarios, configuraciones y quinielas actuales con las que están guardadas en este backup. Esta operación es irreversible.`);
    if (!confirmRestore) return;

    setIsRestoringBackupId(backupDoc.id);
    const toastId = toast.loading('Restaurando base de datos, por favor no cierres la aplicación...');
    try {
      const { snapshot } = backupDoc;
      if (!snapshot) throw new Error("El backup no contiene un snapshot de datos válido");

      // 1. Restore configurations
      if (snapshot.configurations) {
        await runInChunks(snapshot.configurations, 20, async (cfg: any) => {
          const { id, ...cfgData } = cfg;
          await setDoc(doc(db, 'configurations', id), cfgData);
        });
      }

      // 2. Restore leagues
      // Delete current leagues first to ensure clean state
      const currentLeagues = await getDocs(collection(db, 'leagues'));
      await runInChunks(currentLeagues.docs, 20, async (lDoc) => {
        await deleteDoc(doc(db, 'leagues', lDoc.id));
      });

      if (snapshot.leagues) {
        await runInChunks(snapshot.leagues, 20, async (lg: any) => {
          const { id, ...lgData } = lg;
          await setDoc(doc(db, 'leagues', id), lgData);
        });
      }

      // 3. Restore users and their subcollection predictions
      // Delete current users and their predictions first in parallel chunked operations
      const currentUsers = await getDocs(collection(db, 'users'));
      await runInChunks(currentUsers.docs, 10, async (uDoc) => {
        const preds = await getDocs(collection(db, 'users', uDoc.id, 'predictions'));
        await runInChunks(preds.docs, 50, async (pDoc) => {
          await deleteDoc(doc(db, 'users', uDoc.id, 'predictions', pDoc.id));
        });
        await deleteDoc(doc(db, 'users', uDoc.id));
      });

      // Restore user profiles
      if (snapshot.users) {
        await runInChunks(snapshot.users, 50, async (u: any) => {
          const { id, ...uData } = u;
          await setDoc(doc(db, 'users', id), uData);
        });
      }

      // Restore individual predictions
      if (snapshot.predictions) {
        await runInChunks(snapshot.predictions, 100, async (pred: any) => {
          const { userId, matchId, ...predData } = pred;
          await setDoc(doc(db, 'users', userId, 'predictions', matchId), predData);
        });
      }

      toast.success('¡Base de datos restaurada correctamente a partir de la copia de seguridad!', { id: toastId });
    } catch (error: any) {
      console.error('Error al restaurar backup:', error);
      toast.error('Error al restaurar la copia de seguridad: ' + error.message, { id: toastId });
    } finally {
      setIsRestoringBackupId(null);
    }
  };

  const handleDeleteBackup = async (backupId: string, backupLabelStr: string) => {
    if (!user || !isSuperAdmin) {
      toast.error('No tienes permisos de súper administrador para realizar esta acción');
      return;
    }

    const confirmDelete = window.confirm(`¿Estás seguro de que deseas eliminar permanentemente el backup "${backupLabelStr}"?`);
    if (!confirmDelete) return;

    const toastId = toast.loading('Eliminando backup...');
    try {
      await deleteDoc(doc(db, 'backups', backupId));
      toast.success('Copia de seguridad eliminada exitosamente.', { id: toastId });
    } catch (error: any) {
      console.error('Error al eliminar backup:', error);
      toast.error('Error al eliminar backup: ' + error.message, { id: toastId });
    }
  };

  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [foundUsers, setFoundUsers] = useState<any[]>([]);
  const [isRenaming, setIsRenaming] = useState(false);
  const [editLeagueName, setEditLeagueName] = useState('');

  const searchUsers = async (term: string) => {
    setUserSearchTerm(term);
    const cleanTerm = term.trim().toLowerCase();
    if (cleanTerm.length < 3) {
      setFoundUsers([]);
      return;
    }
    
    try {
      // Intentamos buscar por nombre (lowercase) o por email
      const isEmail = cleanTerm.includes('@');
      const searchField = isEmail ? 'searchEmail' : 'searchName';
      
      const q = query(
        collection(db, 'users'),
        where(searchField, '>=', cleanTerm),
        where(searchField, '<=', cleanTerm + '\uf8ff'),
        limit(10)
      );
      
      const snapshot = await getDocs(q);
      const results = snapshot.docs
        .map(doc => doc.data())
        .filter(u => u.uid !== user?.uid && !selectedLeague?.memberUids.includes(u.uid));
      setFoundUsers(results);
    } catch (error) {
      console.error("Error searching users:", error);
    }
  };

  const updateLeagueName = async () => {
    if (!selectedLeagueId || !editLeagueName.trim()) return;
    if (editLeagueName.length > 10) {
      toast.error('El nombre de la liga no puede tener más de 10 caracteres');
      return;
    }
    try {
      await updateDoc(doc(db, 'leagues', selectedLeagueId), {
        name: editLeagueName
      });
      setIsRenaming(false);
      toast.success('Nombre actualizado');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'leagues');
    }
  };

  const inviteUser = async (targetUid: string) => {
    if (!selectedLeagueId) return;
    try {
      await updateDoc(doc(db, 'leagues', selectedLeagueId), {
        memberUids: arrayUnion(targetUid)
      });
      toast.success('Usuario agregado a la quiniela');
      setFoundUsers(prev => prev.filter(u => u.uid !== targetUid));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'leagues');
    }
  };

  const calculateUserPoints = (userPredictions: Prediction[], leagueCompParam?: 'WC' | 'CL', excludeMatchId?: string) => {
    let totalPoints = 0;
    let correctResults = 0;
    let correctWinners = 0;
    let extraPoints = 0;

    // Helper to check actual champion and actual top scorer
    const finalMatch = currentMatches.find(m => (m.group || '').toLowerCase() === 'final') ||
      currentMatches.find(m => (m.matchday === 8 || m.matchday === 17) && !(m.group || '').toLowerCase().includes('third') && !(m.group || '').toLowerCase().includes('tercer'));
    const isFinalFinished = finalMatch ? (
      isSimulationMode 
        ? new Date(finalMatch.date) < new Date(simulatedDate)
        : (['FINISHED', 'FT', 'AWARDED'].includes(finalMatch.status || '') || (apiMatches.length === 0 && new Date(finalMatch.date) < new Date()))
    ) : false;

    let actualChampionId = '';
    if (isFinalFinished && finalMatch) {
      if (finalMatch.actualHomeScore !== null && finalMatch.actualAwayScore !== null) {
        if (finalMatch.actualHomeScore > finalMatch.actualAwayScore) {
          actualChampionId = finalMatch.homeTeamId || '';
        } else if (finalMatch.actualAwayScore > finalMatch.actualHomeScore) {
          actualChampionId = finalMatch.awayTeamId || '';
        } else {
          // Deterministic tie-breaker
          let val = 0;
          for (let i = 0; i < finalMatch.id.length; i++) {
            val += finalMatch.id.charCodeAt(i);
          }
          actualChampionId = (val % 2 === 0 ? finalMatch.homeTeamId : finalMatch.awayTeamId) || '';
        }
      }
    }

    let actualRunnerUpId = '';
    if (isFinalFinished && finalMatch && actualChampionId) {
      actualRunnerUpId = finalMatch.homeTeamId === actualChampionId
        ? (finalMatch.awayTeamId || '')
        : (finalMatch.homeTeamId || '');
    }

    const thirdPlaceMatch = currentMatches.find(m => 
      (m.group || '').toLowerCase().includes('tercer') || 
      (m.group || '').toLowerCase().includes('third') || 
      m.id.endsWith('_m64') || 
      m.id === 'm537389'
    );
    const isThirdFinished = thirdPlaceMatch ? (
      isSimulationMode 
        ? new Date(thirdPlaceMatch.date) < new Date(simulatedDate)
        : (['FINISHED', 'FT', 'AWARDED'].includes(thirdPlaceMatch.status || '') || (apiMatches.length === 0 && new Date(thirdPlaceMatch.date) < new Date()))
    ) : false;

    let actualThirdPlaceId = '';
    if (isThirdFinished && thirdPlaceMatch) {
      if (thirdPlaceMatch.actualHomeScore !== null && thirdPlaceMatch.actualAwayScore !== null) {
        if (thirdPlaceMatch.actualHomeScore > thirdPlaceMatch.actualAwayScore) {
          actualThirdPlaceId = thirdPlaceMatch.homeTeamId || '';
        } else if (thirdPlaceMatch.actualAwayScore > thirdPlaceMatch.actualHomeScore) {
          actualThirdPlaceId = thirdPlaceMatch.awayTeamId || '';
        } else {
          // Deterministic tie-breaker
          let val = 0;
          for (let i = 0; i < thirdPlaceMatch.id.length; i++) {
            val += thirdPlaceMatch.id.charCodeAt(i);
          }
          actualThirdPlaceId = (val % 2 === 0 ? thirdPlaceMatch.homeTeamId : thirdPlaceMatch.awayTeamId) || '';
        }
      }
    }

    let actualTopScorers: string[] = [];
    if (isFinalFinished && currentScorers && currentScorers.length > 0) {
      const maxGoals = Math.max(...currentScorers.map(s => s.goals || 0));
      if (maxGoals > 0) {
        actualTopScorers = currentScorers
          .filter(s => s.goals === maxGoals)
          .map(s => (s.player?.name || '').toLowerCase().trim());
      }
    }

    // Combine predictions to make sure it includes the extras if they are not in the main array
    const allPredictions = [...userPredictions];
    if (!allPredictions.some(p => p.matchId === 'world_champion') && championPrediction) {
      allPredictions.push(championPrediction);
    }
    if (!allPredictions.some(p => p.matchId === 'runner_up') && runnerUpPrediction) {
      allPredictions.push(runnerUpPrediction);
    }
    if (!allPredictions.some(p => p.matchId === 'third_place') && thirdPlacePrediction) {
      allPredictions.push(thirdPlacePrediction);
    }
    if (!allPredictions.some(p => p.matchId === 'top_scorer') && scorerPrediction) {
      allPredictions.push(scorerPrediction);
    }
    if (!allPredictions.some(p => p.matchId === 'best_player') && bestPlayerPrediction) {
      allPredictions.push(bestPlayerPrediction);
    }
    if (!allPredictions.some(p => p.matchId === 'best_goalkeeper') && bestGoalkeeperPrediction) {
      allPredictions.push(bestGoalkeeperPrediction);
    }

    allPredictions.forEach(pred => {
      if (pred.matchId === 'world_champion') {
        if (actualChampionId && pred.championTeamId === actualChampionId) {
          totalPoints += 5; // +5 PTS extra
          extraPoints += 5;
        }
        return;
      }

      if (pred.matchId === 'runner_up') {
        if (actualRunnerUpId && pred.championTeamId === actualRunnerUpId) {
          totalPoints += 3; // +3 PTS extra
          extraPoints += 3;
        }
        return;
      }

      if (pred.matchId === 'third_place') {
        if (actualThirdPlaceId && pred.championTeamId === actualThirdPlaceId) {
          totalPoints += 3; // +3 PTS extra
          extraPoints += 3;
        }
        return;
      }

      if (pred.matchId === 'top_scorer') {
        if (actualTopScorers.length > 0 && pred.scorerPlayerName) {
          const predictedName = pred.scorerPlayerName.toLowerCase().trim();
          if (actualTopScorers.includes(predictedName)) {
            totalPoints += 5; // +5 PTS extra
            extraPoints += 5;
          }
        }
        return;
      }

      if (pred.matchId === 'best_player') {
        const comp = leagueCompParam || activeLeague?.competition || 'WC';
        const config = compConfigs[comp as 'WC' | 'CL'];
        if (config?.actualBestPlayerName && pred.scorerPlayerName) {
          const predictedName = pred.scorerPlayerName.toLowerCase().trim();
          const actualName = config.actualBestPlayerName.toLowerCase().trim();
          if (predictedName === actualName) {
            totalPoints += 5; // +5 PTS extra
            extraPoints += 5;
          }
        }
        return;
      }

      if (pred.matchId === 'best_goalkeeper') {
        const comp = leagueCompParam || activeLeague?.competition || 'WC';
        const config = compConfigs[comp as 'WC' | 'CL'];
        if (config?.actualBestGoalkeeperName && pred.scorerPlayerName) {
          const predictedName = pred.scorerPlayerName.toLowerCase().trim();
          const actualName = config.actualBestGoalkeeperName.toLowerCase().trim();
          if (predictedName === actualName) {
            totalPoints += 5; // +5 PTS extra
            extraPoints += 5;
          }
        }
        return;
      }

      if (excludeMatchId && pred.matchId === excludeMatchId) return;

      if (pred.homeScore === null || pred.awayScore === null) return;

      const actualMatch = currentMatches.find(m => m.id === pred.matchId);
      
      if (!actualMatch) return;

      const isFinished = isSimulationMode 
        ? new Date(actualMatch.date) < new Date(simulatedDate)
        : (['FINISHED', 'FT', 'AWARDED'].includes(actualMatch.status || '') || (apiMatches.length === 0 && new Date(actualMatch.date) < new Date()));
      
      if (!isFinished) return;

      const homeRes = actualMatch.actualHomeScore;
      const awayRes = actualMatch.actualAwayScore;

      if (homeRes === null || awayRes === null) return;

      // Check for Exact Result (3 points)
      if (pred.homeScore === homeRes && pred.awayScore === awayRes) {
        totalPoints += 3;
        correctResults++;
      } 
      // Check for Correct Winner/Draw (1 point)
      else {
        const predResult = Math.sign(pred.homeScore - pred.awayScore);
        const actualResult = Math.sign(homeRes - awayRes);
        
        if (predResult === actualResult) {
          totalPoints += 1;
          correctWinners++;
        }
      }
    });

    return { totalPoints, correctResults, correctWinners, extraPoints };
  };

  const leagueStats = useMemo(() => {
    const stats = {
      totalParticipants: participants.length,
      totalPredictionsCount: 0,
      finishedPredictionsCount: 0,
      totalExactScores: 0,
      totalCorrectWinners: 0,
      totalIncorrect: 0,
      averagePoints: 0,
      highestScore: 0,
      highestParticipantName: 'N/A',
      highestParticipantPhoto: '',
      averageExactPercent: 0,
      averageWinnerPercent: 0,
      bestExactCount: -1,
      bestExactParticipantName: 'N/A',
      bestExactParticipantPhoto: '',
      bestWinnerCount: -1,
      bestWinnerParticipantName: 'N/A',
      bestWinnerParticipantPhoto: '',
      worstWinnerCount: -1,
      worstWinnerParticipantName: 'N/A',
      worstWinnerParticipantPhoto: '',
      participantsBreakdown: [] as any[],
      mostPredictableMatches: [] as any[],
      mostSurprisingMatches: [] as any[],
    };

    if (participants.length === 0) return stats;

    let sumPoints = 0;
    let bestScore = -1;
    let bestScoreName = 'N/A';
    let bestScorePhoto = '';
    let maxExact = -1;
    let maxExactName = 'N/A';
    let maxExactPhoto = '';
    let maxWinner = -1;
    let maxWinnerName = 'N/A';
    let maxWinnerPhoto = '';
    let minWinner = Infinity;
    let minWinnerName = 'N/A';
    let minWinnerPhoto = '';

    const finishedMatchesMap = new Map();
    currentMatches.forEach(m => {
      const isFinished = isSimulationMode 
        ? new Date(m.date) < new Date(simulatedDate)
        : (['FINISHED', 'FT', 'AWARDED'].includes(m.status || '') || (apiMatches.length === 0 && new Date(m.date) < new Date()));
      if (isFinished && m.actualHomeScore !== null && m.actualAwayScore !== null) {
        finishedMatchesMap.set(m.id, m);
      }
    });

    const breakdown = participants.map(p => {
      const preds = participantsPredictions[p.uid] || [];
      const { totalPoints: baseTotalPoints, correctResults, correctWinners } = calculateUserPoints(preds, activeLeague?.competition);

      const otherPts = activeLeague?.configType === 'B' ? (p.otherExtraPoints || 0) : 0;
      const totalPoints = baseTotalPoints + otherPts;

      let userFinishedPredsCount = 0;
      preds.forEach(pred => {
        const m = finishedMatchesMap.get(pred.matchId);
        if (m && pred.homeScore !== null && pred.awayScore !== null) {
          userFinishedPredsCount++;
        }
      });

      sumPoints += totalPoints;

      if (totalPoints > bestScore) {
        bestScore = totalPoints;
        bestScoreName = p.displayName || 'Anónimo';
        bestScorePhoto = p.photoURL || '';
      }
      if (correctResults > maxExact) {
        maxExact = correctResults;
        maxExactName = p.displayName || 'Anónimo';
        maxExactPhoto = p.photoURL || '';
      }
      if (correctWinners > maxWinner) {
        maxWinner = correctWinners;
        maxWinnerName = p.displayName || 'Anónimo';
        maxWinnerPhoto = p.photoURL || '';
      }

      const totalHits = correctResults + correctWinners;
      if (userFinishedPredsCount > 0 && totalHits < minWinner) {
        minWinner = totalHits;
        minWinnerName = p.displayName || 'Anónimo';
        minWinnerPhoto = p.photoURL || '';
      }

      const exactPct = userFinishedPredsCount > 0 ? (correctResults / userFinishedPredsCount) * 100 : 0;
      const winnerPct = userFinishedPredsCount > 0 ? (correctWinners / userFinishedPredsCount) * 100 : 0;
      const incorrectResults = userFinishedPredsCount - correctResults - correctWinners;
      const incorrectPct = userFinishedPredsCount > 0 ? (incorrectResults / userFinishedPredsCount) * 100 : 0;

      stats.totalPredictionsCount += preds.length;
      stats.finishedPredictionsCount += userFinishedPredsCount;
      stats.totalExactScores += correctResults;
      stats.totalCorrectWinners += correctWinners;

      return {
        uid: p.uid,
        displayName: p.displayName || 'Anónimo',
        photoURL: p.photoURL,
        totalPoints,
        correctResults,
        correctWinners,
        incorrectResults,
        finishedPredsCount: userFinishedPredsCount,
        exactPct,
        winnerPct,
        incorrectPct
      };
    });

    stats.averagePoints = participants.length > 0 ? sumPoints / participants.length : 0;
    stats.highestScore = bestScore;
    stats.highestParticipantName = bestScoreName;
    stats.highestParticipantPhoto = bestScorePhoto;
    stats.bestExactCount = maxExact;
    stats.bestExactParticipantName = maxExactName;
    stats.bestExactParticipantPhoto = maxExactPhoto;
    stats.bestWinnerCount = maxWinner;
    stats.bestWinnerParticipantName = maxWinnerName;
    stats.bestWinnerParticipantPhoto = maxWinnerPhoto;
    stats.worstWinnerCount = minWinner === Infinity ? -1 : minWinner;
    stats.worstWinnerParticipantName = minWinnerName;
    stats.worstWinnerParticipantPhoto = minWinnerPhoto;
    stats.participantsBreakdown = breakdown.sort((a, b) => b.totalPoints - a.totalPoints);

    if (stats.finishedPredictionsCount > 0) {
      stats.averageExactPercent = (stats.totalExactScores / stats.finishedPredictionsCount) * 100;
      stats.averageWinnerPercent = ((stats.totalExactScores + stats.totalCorrectWinners) / stats.finishedPredictionsCount) * 100;
      stats.totalIncorrect = stats.finishedPredictionsCount - stats.totalExactScores - stats.totalCorrectWinners;
    }

    // Match predictability analysis
    const matchStats: any[] = [];
    finishedMatchesMap.forEach((m) => {
      let correctCount = 0;
      let exactCount = 0;
      let totalGuessed = 0;

      participants.forEach(p => {
        const preds = participantsPredictions[p.uid] || [];
        const pred = preds.find(pr => pr.matchId === m.id);
        if (pred && pred.homeScore !== null && pred.awayScore !== null) {
          totalGuessed++;
          const homeRes = m.actualHomeScore;
          const awayRes = m.actualAwayScore;
          
          if (pred.homeScore === homeRes && pred.awayScore === awayRes) {
            exactCount++;
            correctCount++;
          } else {
            const predResult = Math.sign(pred.homeScore - pred.awayScore);
            const actualResult = Math.sign(homeRes - awayRes);
            if (predResult === actualResult) {
              correctCount++;
            }
          }
        }
      });

      if (totalGuessed > 0) {
        const homeTeam = currentTeams.find(t => t.id === m.homeTeamId);
        const awayTeam = currentTeams.find(t => t.id === m.awayTeamId);
        matchStats.push({
          matchId: m.id,
          homeTeamName: homeTeam?.name || m.homeTeamName || 'TBD',
          awayTeamName: awayTeam?.name || m.awayTeamName || 'TBD',
          homeTeamCrest: homeTeam?.crest,
          awayTeamCrest: awayTeam?.crest,
          homeTeamFlag: homeTeam?.flag,
          awayTeamFlag: awayTeam?.flag,
          actualHomeScore: m.actualHomeScore,
          actualAwayScore: m.actualAwayScore,
          exactCount,
          correctCount,
          totalGuessed,
          exactPercent: (exactCount / totalGuessed) * 100,
          correctPercent: (correctCount / totalGuessed) * 100,
        });
      }
    });

    const sortedPredictable = [...matchStats].sort((a, b) => b.correctPercent - a.correctPercent);
    const sortedSurprises = [...matchStats].sort((a, b) => a.correctPercent - b.correctPercent);

    stats.mostPredictableMatches = sortedPredictable.slice(0, 3);
    stats.mostSurprisingMatches = sortedSurprises.slice(0, 3);

    return stats;
  }, [participants, participantsPredictions, currentMatches, isSimulationMode, simulatedDate, apiMatches, activeLeague, currentTeams, calculateUserPoints]);

  const evolutionData = useMemo(() => {
    if (!participants || participants.length === 0 || !currentMatches || currentMatches.length === 0) {
      return null;
    }

    const finishedMatches = currentMatches
      .filter(m => {
        const isFinished = isSimulationMode 
          ? new Date(m.date) < new Date(simulatedDate)
          : (['FINISHED', 'FT', 'AWARDED'].includes(m.status || '') || (apiMatches.length === 0 && new Date(m.date) < new Date()));
        return isFinished && m.actualHomeScore !== null && m.actualAwayScore !== null;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    if (finishedMatches.length === 0) {
      return null;
    }

    const daysMap: Record<string, Match[]> = {};
    finishedMatches.forEach(m => {
      if (m.date) {
        const dateStr = new Date(m.date).toISOString().split('T')[0];
        if (!daysMap[dateStr]) {
          daysMap[dateStr] = [];
        }
        daysMap[dateStr].push(m);
      }
    });

    const sortedDates = Object.keys(daysMap).sort();
    
    const timeline: { dateStr: string; label: string; matches: Match[] }[] = [
      { dateStr: 'start', label: 'Inicio', matches: [] }
    ];

    sortedDates.forEach((dStr) => {
      const dateObj = new Date(dStr + 'T12:00:00');
      const formattedDate = dateObj.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
      timeline.push({
        dateStr: dStr,
        label: formattedDate,
        matches: daysMap[dStr]
      });
    });

    const stepsData = timeline.map((step, stepIdx) => {
      const matchesUpToStep = timeline
        .slice(1, stepIdx + 1)
        .flatMap(s => s.matches);

      const matchesUpToStepIds = new Set(matchesUpToStep.map(m => m.id));

      const participantsPoints = participants.map(p => {
        const preds = participantsPredictions[p.uid] || [];
        const predsUpToStep = preds.filter(pred => matchesUpToStepIds.has(pred.matchId));

        let predPoints = 0;
        let correctResultsCount = 0;
        let correctWinnersCount = 0;

        predsUpToStep.forEach(pred => {
          const match = matchesUpToStep.find(m => m.id === pred.matchId);
          if (match && pred.homeScore !== null && pred.awayScore !== null && match.actualHomeScore !== null && match.actualAwayScore !== null) {
            const homeRes = match.actualHomeScore;
            const awayRes = match.actualAwayScore;
            
            if (pred.homeScore === homeRes && pred.awayScore === awayRes) {
              predPoints += 3;
              correctResultsCount++;
            } else {
              const predResult = Math.sign(pred.homeScore - pred.awayScore);
              const actualResult = Math.sign(homeRes - awayRes);
              if (predResult === actualResult) {
                predPoints += 1;
                correctWinnersCount++;
              }
            }
          }
        });

        let bonusPoints = 0;
        const finalMatch = currentMatches.find(m => (m.group || '').toLowerCase() === 'final') ||
          currentMatches.find(m => (m.matchday === 8 || m.matchday === 17) && !(m.group || '').toLowerCase().includes('third') && !(m.group || '').toLowerCase().includes('tercer'));
        const isFinalInStep = finalMatch && matchesUpToStepIds.has(finalMatch.id);
        
        if (isFinalInStep && finalMatch) {
          let actualChampionId = '';
          if (finalMatch.actualHomeScore !== null && finalMatch.actualAwayScore !== null) {
            if (finalMatch.actualHomeScore > finalMatch.actualAwayScore) {
              actualChampionId = finalMatch.homeTeamId || '';
            } else if (finalMatch.actualAwayScore > finalMatch.actualHomeScore) {
              actualChampionId = finalMatch.awayTeamId || '';
            } else {
              let val = 0;
              for (let i = 0; i < finalMatch.id.length; i++) {
                val += finalMatch.id.charCodeAt(i);
              }
              actualChampionId = (val % 2 === 0 ? finalMatch.homeTeamId : finalMatch.awayTeamId) || '';
            }
          }

          let actualRunnerUpId = '';
          if (actualChampionId) {
            actualRunnerUpId = finalMatch.homeTeamId === actualChampionId
              ? (finalMatch.awayTeamId || '')
              : (finalMatch.homeTeamId || '');
          }

          const champPred = preds.find(pr => pr.matchId === 'world_champion');
          if (champPred && champPred.championTeamId === actualChampionId && actualChampionId) {
            bonusPoints += 5;
          }
          const runPred = preds.find(pr => pr.matchId === 'runner_up');
          if (runPred && runPred.championTeamId === actualRunnerUpId && actualRunnerUpId) {
            bonusPoints += 3;
          }

          const thirdPlaceMatch = currentMatches.find(m => 
            (m.group || '').toLowerCase().includes('tercer') || 
            (m.group || '').toLowerCase().includes('third') || 
            m.id.endsWith('_m64') || 
            m.id === 'm537389'
          );
          const isThirdInStep = thirdPlaceMatch && matchesUpToStepIds.has(thirdPlaceMatch.id);
          if (isThirdInStep && thirdPlaceMatch) {
            let actualThirdPlaceId = '';
            if (thirdPlaceMatch.actualHomeScore !== null && thirdPlaceMatch.actualAwayScore !== null) {
              if (thirdPlaceMatch.actualHomeScore > thirdPlaceMatch.actualAwayScore) {
                actualThirdPlaceId = thirdPlaceMatch.homeTeamId || '';
              } else if (thirdPlaceMatch.actualAwayScore > thirdPlaceMatch.actualHomeScore) {
                actualThirdPlaceId = thirdPlaceMatch.awayTeamId || '';
              } else {
                let val = 0;
                for (let i = 0; i < thirdPlaceMatch.id.length; i++) {
                  val += thirdPlaceMatch.id.charCodeAt(i);
                }
                actualThirdPlaceId = (val % 2 === 0 ? thirdPlaceMatch.homeTeamId : thirdPlaceMatch.awayTeamId) || '';
              }
            }
            const thirdPred = preds.find(pr => pr.matchId === 'third_place');
            if (thirdPred && thirdPred.championTeamId === actualThirdPlaceId && actualThirdPlaceId) {
              bonusPoints += 3;
            }
          }

          let actualTopScorers: string[] = [];
          if (currentScorers && currentScorers.length > 0) {
            const maxGoals = Math.max(...currentScorers.map(s => s.goals || 0));
            if (maxGoals > 0) {
              actualTopScorers = currentScorers
                .filter(s => s.goals === maxGoals)
                .map(s => (s.player?.name || '').toLowerCase().trim());
            }
          }
          const scorerPred = preds.find(pr => pr.matchId === 'top_scorer');
          if (scorerPred && scorerPred.scorerPlayerName && actualTopScorers.includes(scorerPred.scorerPlayerName.toLowerCase().trim())) {
            bonusPoints += 5;
          }

          const comp = activeLeague?.competition || 'WC';
          const config = compConfigs[comp as 'WC' | 'CL'];
          
          const bPlayerPred = preds.find(pr => pr.matchId === 'best_player');
          if (config?.actualBestPlayerName && bPlayerPred && bPlayerPred.scorerPlayerName && bPlayerPred.scorerPlayerName.toLowerCase().trim() === config.actualBestPlayerName.toLowerCase().trim()) {
            bonusPoints += 5;
          }

          const bGoalkPred = preds.find(pr => pr.matchId === 'best_goalkeeper');
          if (config?.actualBestGoalkeeperName && bGoalkPred && bGoalkPred.scorerPlayerName && bGoalkPred.scorerPlayerName.toLowerCase().trim() === config.actualBestGoalkeeperName.toLowerCase().trim()) {
            bonusPoints += 5;
          }
        }

        const otherPts = activeLeague?.configType === 'B' ? (p.otherExtraPoints || 0) : 0;
        const totalPoints = predPoints + bonusPoints + otherPts;

        return {
          uid: p.uid,
          name: p.displayName || 'Anónimo',
          photoURL: p.photoURL,
          points: totalPoints,
          predPoints,
          bonusPoints,
          correctResults: correctResultsCount,
          correctWinners: correctWinnersCount
        };
      });

      const sortedParticipants = [...participantsPoints].sort((a, b) => b.points - a.points);
      const rankedParticipants = sortedParticipants.map((p, idx) => ({
        ...p,
        rank: idx + 1
      }));

      return {
        stepIdx,
        dateStr: step.dateStr,
        label: step.label,
        matchesCount: step.matches.length,
        participants: rankedParticipants
      };
    });

    return stepsData;
  }, [currentMatches, participants, participantsPredictions, isSimulationMode, simulatedDate, apiMatches, activeLeague, currentScorers, compConfigs]);

  useEffect(() => {
    let timer: any = null;
    if (isAnimPlaying) {
      timer = setInterval(() => {
        setAnimStep((prev) => {
          if (evolutionData && prev >= evolutionData.length - 1) {
            setIsAnimPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, animSpeed);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isAnimPlaying, animSpeed, evolutionData]);

  // Set default animStep to the latest day/step when evolution data is loaded or changed
  useEffect(() => {
    if (evolutionData && evolutionData.length > 0) {
      setAnimStep(evolutionData.length - 1);
    }
  }, [evolutionData]);

  // Seed Test Users
  const seedTestUsers = async () => {
    const testUsers = [
      { uid: 'test_1', displayName: 'Prueba 1', photoURL: 'https://picsum.photos/seed/p1/100/100', totalPoints: 45, correctResults: 3, correctWinners: 12 },
      { uid: 'test_2', displayName: 'Prueba 2', photoURL: 'https://picsum.photos/seed/p2/100/100', totalPoints: 38, correctResults: 2, correctWinners: 10 },
    ];

    try {
      for (const u of testUsers) {
        const ref = doc(db, 'users', u.uid);
        await setDoc(ref, u);
      }
      toast.success('Usuarios de prueba creados');
    } catch (error) {
      console.error("Seeding error:", error);
      handleFirestoreError(error, OperationType.WRITE, 'users/test_x');
    }
  };

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const emailLower = currentUser.email?.toLowerCase();
        
        if (!emailLower) {
          setUser(null);
          await signOut(auth);
          setIsAuthReady(true);
          return;
        }

        setUser(currentUser);

        // Ensure user profile exists in Firestore
        const userRef = doc(db, 'users', currentUser.uid);
        try {
          const emailLower = currentUser.email?.toLowerCase() || '';
          const docId = emailLower;
          
          let isReallyAdmin = isAdminEmail(currentUser.email);
          let adminRole = isReallyAdmin ? (emailLower === 'melaniagonzalez@gmail.com' ? 'superadmin' : 'admin') : 'none';
          let requestStatus = 'none';

          // Check if admins document exists
          if (!isReallyAdmin && docId) {
            const adminDoc = await getDoc(doc(db, 'admins', docId));
            if (adminDoc.exists()) {
              isReallyAdmin = true;
              adminRole = adminDoc.data().role || 'admin';
            }
          }

          // Check requestStatus
          const reqDoc = await getDoc(doc(db, 'adminRequests', currentUser.uid));
          if (reqDoc.exists()) {
            requestStatus = reqDoc.data().status || 'pending';
            if (requestStatus === 'approved') {
              isReallyAdmin = true;
              adminRole = 'admin';
            }
          }

          if (isReallyAdmin && emailLower) {
            if (!DYNAMIC_ADMIN_EMAILS.includes(emailLower)) {
              DYNAMIC_ADMIN_EMAILS.push(emailLower);
            }
          }

          const userDoc = await getDoc(userRef);
          const defaultName = isReallyAdmin ? 'Administrador' : 'Usuario de Quiniela';
          const finalDisplayName = currentUser.displayName || defaultName;

          const userData: any = {
            uid: currentUser.uid,
            displayName: finalDisplayName,
            email: currentUser.email || '',
            searchName: finalDisplayName.toLowerCase(),
            searchEmail: (currentUser.email || '').toLowerCase(),
            photoURL: currentUser.photoURL || '',
            isAdmin: isReallyAdmin,
            adminRequestStatus: requestStatus,
            adminRole: adminRole,
            appVersion: APP_VERSION
          };
          
          if (!userDoc.exists()) {
            userData.totalPoints = 0;
            userData.correctResults = 0;
            userData.correctWinners = 0;
            await setDoc(userRef, userData);
          } else {
            await updateDoc(userRef, userData);
          }
        } catch (error) {
          console.error("Error setting up user profile:", error);
        }
      } else {
        setUser(null);
      }
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Sync Predictions from Firestore for active participant
  useEffect(() => {
    if (!isAuthReady) return;

    const targetLeagueId = user ? selectedLeagueId : guestLeagueId;
    if (!targetLeagueId) {
      // Not in any league, load blank predictions
      const blank = currentMatches.map(m => ({ matchId: m.id, homeScore: null, awayScore: null }));
      setPredictions(blank);
      dbPredictionsRef.current = blank;
      setChampionPrediction(null);
      dbChampionPredictionRef.current = null;
      setRunnerUpPrediction(null);
      dbRunnerUpPredictionRef.current = null;
      setThirdPlacePrediction(null);
      dbThirdPlacePredictionRef.current = null;
      setScorerPrediction(null);
      dbScorerPredictionRef.current = null;
      setBestPlayerPrediction(null);
      dbBestPlayerPredictionRef.current = null;
      setBestGoalkeeperPrediction(null);
      dbBestGoalkeeperPredictionRef.current = null;
      setLocalOtherExtraPoints(0);
      dbOtherExtraPointsRef.current = 0;
      setIsPredictionsLoading(false);
      return;
    }

    const targetId = activeParticipantId || (user ? user.uid : null);
    if (!targetId) {
      const blank = currentMatches.map(m => ({ matchId: m.id, homeScore: null, awayScore: null }));
      setPredictions(blank);
      dbPredictionsRef.current = blank;
      setChampionPrediction(null);
      dbChampionPredictionRef.current = null;
      setRunnerUpPrediction(null);
      dbRunnerUpPredictionRef.current = null;
      setThirdPlacePrediction(null);
      dbThirdPlacePredictionRef.current = null;
      setScorerPrediction(null);
      dbScorerPredictionRef.current = null;
      setBestPlayerPrediction(null);
      dbBestPlayerPredictionRef.current = null;
      setBestGoalkeeperPrediction(null);
      dbBestGoalkeeperPredictionRef.current = null;
      setLocalOtherExtraPoints(0);
      dbOtherExtraPointsRef.current = 0;
      setIsPredictionsLoading(false);
      return;
    }

    // Reset local state first to prevent showing stale data from previous participant while loading
    setIsPredictionsLoading(true);
    const blank = currentMatches.map(m => ({ matchId: m.id, homeScore: null, awayScore: null }));
    setPredictions(blank);
    setChampionPrediction(null);
    setRunnerUpPrediction(null);
    setThirdPlacePrediction(null);
    setScorerPrediction(null);
    setBestPlayerPrediction(null);
    setBestGoalkeeperPrediction(null);
    setLocalOtherExtraPoints(0);
    dbOtherExtraPointsRef.current = 0;

    // Subscribe to participant user doc for otherExtraPoints
    const userRef = doc(db, 'users', targetId);
    const userUnsubscribe = onSnapshot(userRef, (userSnap) => {
      if (userSnap.exists()) {
        const uData = userSnap.data();
        const otherPtsVal = uData.otherExtraPoints || 0;
        setLocalOtherExtraPoints(otherPtsVal);
        dbOtherExtraPointsRef.current = otherPtsVal;
      } else {
        setLocalOtherExtraPoints(0);
        dbOtherExtraPointsRef.current = 0;
      }
    }, (error) => {
      console.warn("Could not load user extra points snapshot:", error);
    });

    const predictionsRef = collection(db, 'users', targetId, 'predictions');
    const unsubscribe = onSnapshot(predictionsRef, (snapshot) => {
      const firestorePredictions = snapshot.docs.map(doc => doc.data() as Prediction);
      
      // Merge with all matches to ensure we have a full list
      const fullPredictions = currentMatches.map(m => {
        const found = firestorePredictions.find(p => p.matchId === m.id);
        return found || { matchId: m.id, homeScore: null, awayScore: null };
      });
      setPredictions(fullPredictions);
      dbPredictionsRef.current = fullPredictions;

      const champ = firestorePredictions.find(p => p.matchId === 'world_champion');
      const runnerUp = firestorePredictions.find(p => p.matchId === 'runner_up');
      const thirdPlace = firestorePredictions.find(p => p.matchId === 'third_place');
      const scorer = firestorePredictions.find(p => p.matchId === 'top_scorer');
      const bestPlayer = firestorePredictions.find(p => p.matchId === 'best_player');
      const bestGoalkeeper = firestorePredictions.find(p => p.matchId === 'best_goalkeeper');

      const initialChamp = champ || {
        matchId: 'world_champion',
        homeScore: null,
        awayScore: null,
        championTeamId: null,
        championTeamName: null,
        championTeamFlag: null
      };
      setChampionPrediction(initialChamp);
      dbChampionPredictionRef.current = initialChamp;

      const initialRunnerUp = runnerUp || {
        matchId: 'runner_up',
        homeScore: null,
        awayScore: null,
        championTeamId: null,
        championTeamName: null,
        championTeamFlag: null
      };
      setRunnerUpPrediction(initialRunnerUp);
      dbRunnerUpPredictionRef.current = initialRunnerUp;

      const initialThirdPlace = thirdPlace || {
        matchId: 'third_place',
        homeScore: null,
        awayScore: null,
        championTeamId: null,
        championTeamName: null,
        championTeamFlag: null
      };
      setThirdPlacePrediction(initialThirdPlace);
      dbThirdPlacePredictionRef.current = initialThirdPlace;

      const initialScorer = scorer || {
        matchId: 'top_scorer',
        homeScore: null,
        awayScore: null,
        scorerPlayerName: null,
        scorerTeamName: null,
        scorerTeamFlag: null
      };
      setScorerPrediction(initialScorer);
      dbScorerPredictionRef.current = initialScorer;

      const initialBestPlayer = bestPlayer || {
        matchId: 'best_player',
        homeScore: null,
        awayScore: null,
        scorerPlayerName: null,
        scorerTeamName: null,
        scorerTeamFlag: null
      };
      setBestPlayerPrediction(initialBestPlayer);
      dbBestPlayerPredictionRef.current = initialBestPlayer;

      const initialBestGoalkeeper = bestGoalkeeper || {
        matchId: 'best_goalkeeper',
        homeScore: null,
        awayScore: null,
        scorerPlayerName: null,
        scorerTeamName: null,
        scorerTeamFlag: null
      };
      setBestGoalkeeperPrediction(initialBestGoalkeeper);
      dbBestGoalkeeperPredictionRef.current = initialBestGoalkeeper;
      setIsPredictionsLoading(false);
    }, (error) => {
      handleFirebaseError("predicciones", error);
      setIsPredictionsLoading(false);
    });

    return () => {
      unsubscribe();
      userUnsubscribe();
    };
  }, [user, isAuthReady, activeParticipantId, selectedLeagueId, guestLeagueId, currentMatches]);

  // Recalculate leaderboard dynamically whenever participants list, their predictions, or matches change
  useEffect(() => {
    // 1. Find the latest match that has scores
    const finishedOrLiveMatches = currentMatches.filter(m => m.actualHomeScore !== null && m.actualAwayScore !== null);
    const latestMatch = finishedOrLiveMatches.reduce((latest, current) => {
      if (!latest) return current;
      return new Date(current.date || 0).getTime() > new Date(latest.date || 0).getTime() ? current : latest;
    }, null as any);

    // 2. Compute current and previous points for everyone
    const recalculated = participants.map(p => {
      const userPreds = participantsPredictions[p.uid];
      if (userPreds === undefined) {
        // Fallback to what is stored in Firestore user document initially (still loading)
        return {
          ...p,
          totalPoints: p.totalPoints || 0,
          correctResults: p.correctResults || 0,
          correctWinners: p.correctWinners || 0,
          extraPoints: p.extraPoints || 0,
          prevPoints: p.totalPoints || 0
        };
      }
      
      const { totalPoints, correctResults, correctWinners, extraPoints } = calculateUserPoints(userPreds, activeLeague?.competition);
      
      let prevPoints = totalPoints;
      if (latestMatch) {
        const { totalPoints: computedPrev } = calculateUserPoints(userPreds, activeLeague?.competition, latestMatch.id);
        prevPoints = computedPrev;
      }

      const otherPts = activeLeague?.configType === 'B' ? (p.otherExtraPoints || 0) : 0;

      return {
        ...p,
        totalPoints: totalPoints + otherPts,
        correctResults,
        correctWinners,
        extraPoints,
        prevPoints: prevPoints + otherPts
      };
    });
    
    // Sort descending by current totalPoints
    const sortedCurrent = [...recalculated].sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));

    // Sort descending by previous points (excluding the latest match)
    const sortedPrev = [...recalculated].sort((a, b) => (b.prevPoints || 0) - (a.prevPoints || 0));

    // Map uid -> previous 0-indexed rank
    const prevRankMap: Record<string, number> = {};
    sortedPrev.forEach((item, idx) => {
      prevRankMap[item.uid] = idx;
    });

    // Assign trend "up" | "down" | "same"
    const finalLeaderboard = sortedCurrent.map((item, currentIdx) => {
      const prevIdx = prevRankMap[item.uid];
      let trend: 'up' | 'down' | 'same' = 'same';
      if (prevIdx !== undefined && latestMatch) {
        if (currentIdx < prevIdx) {
          trend = 'up';
        } else if (currentIdx > prevIdx) {
          trend = 'down';
        }
      }
      return {
        ...item,
        trend
      };
    });

    setLeaderboard(finalLeaderboard);
  }, [participants, participantsPredictions, currentMatches, isSimulationMode, simulatedDate, compConfigs, activeLeague]);

  useEffect(() => {
    if (!hasShownCongratsThisLoad && leaderboard && leaderboard.length > 0) {
      // Check if final match has finished
      const finalMatch = currentMatches.find(m => (m.group || '').toLowerCase() === 'final') ||
        currentMatches.find(m => (m.matchday === 8 || m.matchday === 17) && !(m.group || '').toLowerCase().includes('third') && !(m.group || '').toLowerCase().includes('tercer'));
      const isFinalFinished = finalMatch ? (
        isSimulationMode 
          ? new Date(finalMatch.date) < new Date(simulatedDate)
          : (['FINISHED', 'FT', 'AWARDED'].includes(finalMatch.status || '') || (apiMatches.length === 0 && new Date(finalMatch.date) < new Date()))
      ) : false;

      // Check if actual best player and best goalkeeper are in the database
      const currentCompConfig = compConfigs[activeLeague?.competition || 'WC'];
      const activeLeagueBestPlayerName = currentCompConfig?.actualBestPlayerName;
      const activeLeagueBestGoalkeeperName = currentCompConfig?.actualBestGoalkeeperName;
      const hasExtraPointsInDb = !!(
        activeLeagueBestPlayerName && activeLeagueBestPlayerName.trim() !== '' &&
        activeLeagueBestGoalkeeperName && activeLeagueBestGoalkeeperName.trim() !== ''
      );

      if (isFinalFinished && hasExtraPointsInDb) {
        setShowCongratsPopup(true);
        setHasShownCongratsThisLoad(true);
      }
    }
  }, [leaderboard, hasShownCongratsThisLoad, currentMatches, isSimulationMode, simulatedDate, apiMatches, compConfigs, activeLeague]);

  // Hold latest calculations and status in a sync ref to avoid triggering hot reload loops with state updates
  const syncStateRef = useRef({
    user,
    leaderboard,
    participants,
    participantsPredictions,
    isSuperAdmin,
    isApprovedAdmin,
    activeLeague
  });

  useEffect(() => {
    syncStateRef.current = {
      user,
      leaderboard,
      participants,
      participantsPredictions,
      isSuperAdmin,
      isApprovedAdmin,
      activeLeague
    };
  }, [user, leaderboard, participants, participantsPredictions, isSuperAdmin, isApprovedAdmin, activeLeague]);

  // Auto-sync computed leaderboard points back to Firestore to avoid stale points in list on first load, limited to at most once per minute
  useEffect(() => {
    const syncLeaderboardPoints = async () => {
      const {
        user,
        leaderboard,
        participants,
        participantsPredictions,
        isSuperAdmin,
        isApprovedAdmin,
        activeLeague
      } = syncStateRef.current;

      if (!user || leaderboard.length === 0) return;
      
      // Check if predictions are still loading or missing for any participant.
      // This blocks writing incomplete temporary calculations (such as points set to 0 during loading) to Firestore.
      const anyPending = participants.some(p => participantsPredictions[p.uid] === undefined);
      if (anyPending) {
        return;
      }

      console.log('Running throttled periodic points sync to Firestore...', new Date().toISOString());
      
      for (const p of leaderboard) {
        // Find the raw version of this participant in the `participants` state to see if data differs from Firestore
        const original = participants.find(op => op.uid === p.uid);
        if (!original) continue;
        
        const hasChanged = 
          p.totalPoints !== (original.totalPoints ?? 0) ||
          p.correctResults !== (original.correctResults ?? 0) ||
          p.correctWinners !== (original.correctWinners ?? 0) ||
          p.extraPoints !== (original.extraPoints ?? 0);
          
        if (hasChanged) {
          const isSelf = p.uid === user.uid;
          const isLeagueCreator = activeLeague?.creatorId === user.uid;
          const isAllowedToManage = isSuperAdmin || isApprovedAdmin || isLeagueCreator;
          const isVirtual = p.uid.startsWith('p_') || original.isParticipant === true;
          
          // Critical block: Regular users must NEVER attempt to sync or write points for other/virtual users.
          // Doing so causes PERMISSION_DENIED spam and heavy database read operations.
          const canUpdate = isSelf || (isVirtual && isAllowedToManage);
          
          if (canUpdate) {
            console.log(`Periodic update matches: Auto-updating Firestore points for participant ${p.displayName || p.uid}:`, {
              totalPoints: p.totalPoints,
              correctResults: p.correctResults,
              correctWinners: p.correctWinners,
              extraPoints: p.extraPoints
            });
            try {
              await setDoc(doc(db, 'users', p.uid), {
                totalPoints: p.totalPoints,
                correctResults: p.correctResults,
                correctWinners: p.correctWinners,
                extraPoints: p.extraPoints,
                lastUpdatedAt: new Date().toISOString()
              }, { merge: true });
            } catch (err) {
              console.warn(`Could not auto-save calculated points for ${p.uid}:`, err);
            }
          }
        }
      }
    };

    // Run first time after a short delay (e.g. 10 seconds)
    const initialTimeout = setTimeout(() => {
      syncLeaderboardPoints();
    }, 10000);

    // Then run every 60 seconds (1 minute)
    const interval = setInterval(syncLeaderboardPoints, 60000);

    return () => {
      clearTimeout(initialTimeout);
      clearInterval(interval);
    };
  }, []);

  // Obtener estadísticas de predicciones llenas y listas de predicciones para cada participante de la quiniela
  useEffect(() => {
    if (participants.length === 0) {
      setPredictionsStats({});
      setParticipantsPredictions({});
      Object.keys(predictionListenersRef.current).forEach(uid => {
        predictionListenersRef.current[uid]();
      });
      predictionListenersRef.current = {};
      return;
    }

    const currentUids = new Set(participants.map(p => p.uid));

    // 1. Limpiar escuchadores de usuarios que ya no pertenecen a los participantes actuales
    Object.keys(predictionListenersRef.current).forEach(uid => {
      if (!currentUids.has(uid)) {
        try {
          predictionListenersRef.current[uid]();
        } catch (e) {
          console.error("Error cleaning up prediction listener for", uid, e);
        }
        delete predictionListenersRef.current[uid];
        setPredictionsStats(prev => {
          const updated = { ...prev };
          delete updated[uid];
          return updated;
        });
        setParticipantsPredictions(prev => {
          const updated = { ...prev };
          delete updated[uid];
          return updated;
        });
      }
    });

    // 2. Crear escuchadores para los nuevos participantes que no tienen un escuchador activo
    participants.forEach(p => {
      if (!predictionListenersRef.current[p.uid]) {
        const predictionsRef = collection(db, 'users', p.uid, 'predictions');
        const unsubscribe = onSnapshot(predictionsRef, (snapshot) => {
          const docs = snapshot.docs;
          const predsList = docs.map(doc => doc.data() as Prediction);
          const filledMatchesCount = predsList.filter(pred => 
            pred.matchId !== 'world_champion' && pred.matchId !== 'top_scorer' &&
            pred.matchId !== 'best_player' && pred.matchId !== 'best_goalkeeper' &&
            pred.matchId !== 'runner_up' && pred.matchId !== 'third_place' &&
            pred.homeScore !== null && pred.homeScore !== undefined && 
            pred.awayScore !== null && pred.awayScore !== undefined
          ).length;
          
          const champPred = predsList.find(pred => pred.matchId === 'world_champion');
          const hasChampion = champPred && champPred.championTeamId !== null && champPred.championTeamId !== undefined;

          const runnerUpPred = predsList.find(pred => pred.matchId === 'runner_up');
          const hasRunnerUp = runnerUpPred && runnerUpPred.championTeamId !== null && runnerUpPred.championTeamId !== undefined;

          const thirdPlacePred = predsList.find(pred => pred.matchId === 'third_place');
          const hasThirdPlace = thirdPlacePred && thirdPlacePred.championTeamId !== null && thirdPlacePred.championTeamId !== undefined;
          
          const scorerPred = predsList.find(pred => pred.matchId === 'top_scorer');
          const hasScorer = scorerPred && scorerPred.scorerPlayerName !== null && scorerPred.scorerPlayerName !== undefined && scorerPred.scorerPlayerName !== '';
          
          const bestPlayerPred = predsList.find(pred => pred.matchId === 'best_player');
          const hasBestPlayer = bestPlayerPred && bestPlayerPred.scorerPlayerName !== null && bestPlayerPred.scorerPlayerName !== undefined && bestPlayerPred.scorerPlayerName !== '';

          const bestGoalkeeperPred = predsList.find(pred => pred.matchId === 'best_goalkeeper');
          const hasBestGoalkeeper = bestGoalkeeperPred && bestGoalkeeperPred.scorerPlayerName !== null && bestGoalkeeperPred.scorerPlayerName !== undefined && bestGoalkeeperPred.scorerPlayerName !== '';

          const filledCount = filledMatchesCount + (hasChampion ? 1 : 0) + (hasRunnerUp ? 1 : 0) + (hasThirdPlace ? 1 : 0) + (hasScorer ? 1 : 0) + (hasBestPlayer ? 1 : 0) + (hasBestGoalkeeper ? 1 : 0);
          
          setPredictionsStats(prev => ({
            ...prev,
            [p.uid]: {
              filled: filledCount,
              total: currentMatches.length + 6
            }
          }));

          setParticipantsPredictions(prev => ({
            ...prev,
            [p.uid]: predsList
          }));
        }, (error) => {
          handleFirebaseError(`predicciones calculadas del participante ${p.uid}`, error);
        });

        predictionListenersRef.current[p.uid] = unsubscribe;
      }
    });
  }, [participants, currentMatches.length]);

  const handleGoogleLogin = async (intent: 'existing_admin' | 'request_admin') => {
    try {
      setAdminLoginState('authenticating');
      const result = await signInWithPopup(auth, googleProvider);
      const currentUser = result.user;
      
      if (!currentUser || !currentUser.email) {
        throw new Error("No se pudo obtener el correo de Google");
      }

      const emailLower = currentUser.email.toLowerCase();
      const docId = emailLower;
      
      // If Super Admin
      if (emailLower === 'melaniagonzalez@gmail.com') {
        setUser(currentUser);
        setAdminLoginState(null);
        toast.success(`¡Bienvenida Súper Admin, ${currentUser.displayName}!`);
        return;
      }

      // Check if they are in the admins collection
      const adminDoc = await getDoc(doc(db, 'admins', docId));
      if (adminDoc.exists()) {
        setUser(currentUser);
        setAdminLoginState(null);
        toast.success(`¡Bienvenido Administrador!`);
        return;
      }

      // Check access requests
      const reqDoc = await getDoc(doc(db, 'adminRequests', currentUser.uid));
      if (reqDoc.exists()) {
        setUser(currentUser);
        setAdminLoginState(null);
        toast.success('Sesión iniciada');
      } else {
        if (intent === 'existing_admin') {
          setPendingApprovalUser(currentUser);
          setAdminLoginState('not_registered');
        } else {
          // Automatic request creation
          await setDoc(doc(db, 'adminRequests', currentUser.uid), {
            uid: currentUser.uid,
            email: emailLower,
            displayName: currentUser.displayName || 'Anónimo',
            photoURL: currentUser.photoURL || '',
            status: 'pending',
            notified: false,
            createdAt: new Date().toISOString()
          });
          try {
            await updateDoc(doc(db, 'users', currentUser.uid), {
              adminRequestStatus: 'pending',
              adminRole: 'none',
              isAdmin: false
            });
          } catch (e) {
            // ignore if document doesn't exist yet
          }
          setJustRequestedInSession(true);
          setUser(currentUser);
          setAdminLoginState(null);
          toast.success('Solicitud enviada con éxito');
        }
      }
    } catch (error) {
      console.error("Authentication error during admin flow:", error);
      const errMsg = error instanceof Error ? error.message : String(error);
      toast.error(`Error al iniciar sesión: ${errMsg}`);
      setUser(null);
      await signOut(auth);
      setAdminLoginState('ask');
    }
  };

  const handleLogin = async () => {
    setAdminLoginState('ask');
  };

  const handleLogout = async () => {
    try {
      setUser(null);
      setAdminLoginState(null);
      setPendingApprovalUser(null);
      setJustRequestedInSession(false);
      setCurrentUserRequest(null);
      setCurrentUserAdminConfig(null);
      await signOut(auth);
      toast.success('Sesión cerrada');
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    if ((activeTab === 'quiniela' || predictionsEditMode) && !user) {
      localStorage.setItem('wc_predictions', JSON.stringify(predictions));
    }
  }, [predictions, user, activeTab, predictionsEditMode]);

  useEffect(() => {
    if (activeTab === 'noticias' && (!newsData || newsData.simulated !== isSimulationMode)) {
      fetchNews();
    }
  }, [activeTab, isSimulationMode, simulatedDate]);

  const fetchNews = async () => {
    setLoadingNews(true);
    try {
      if (isSimulationMode) {
        // Mock 2022 News
        setTimeout(() => {
          setNewsData({
            fixtures: MATCHES_2022.filter(m => new Date(m.date) < new Date(simulatedDate)).map(m => ({
              teams: {
                home: { name: TEAMS_2022.find(t => t.id === m.homeTeamId)?.name, logo: '' },
                away: { name: TEAMS_2022.find(t => t.id === m.awayTeamId)?.name, logo: '' }
              },
              goals: { home: m.actualHomeScore, away: m.actualAwayScore },
              fixture: { status: { long: 'Match Finished' }, date: m.date }
            })),
            simulated: true
          });
          setLoadingNews(false);
        }, 800);
        return;
      }
      const competition = activeLeague?.competition || 'WC';
      const response = await apiFetch(`/api/results/${competition}?t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();
        setNewsData(data);
      } else {
        // En entornos como Netlify sin backend, usamos un fallback silencioso
        console.warn('Backend API no disponible (404). Usando datos locales.');
        setNewsData({ fixtures: [], simulated: false });
      }
    } catch (error) {
      console.error('Error fetching results:', error);
      // Fallback para evitar que la UI se rompa
      setNewsData({ fixtures: [], simulated: false });
    } finally {
      setLoadingNews(false);
    }
  };

  const handleScoreChange = async (matchId: string, side: 'home' | 'away', value: string) => {
    const score = value === '' ? null : parseInt(value);
    if (score !== null && (isNaN(score) || score < 0)) return;

    const newPredictions = predictions.map(p => 
      p.matchId === matchId 
        ? { ...p, [side === 'home' ? 'homeScore' : 'awayScore']: score }
        : p
    );

    setPredictions(newPredictions);
    setHasUnsavedChanges(true);
  };

  const handleSavePredictions = async () => {
    if (!hasUnsavedChanges || isPredictionsLoading) return;
    
    setIsSyncing(true);
    try {
      // First verify if the user is running the latest version
      const isUpToDate = await verifyLatestVersion();
      if (!isUpToDate) {
        setIsSyncing(false);
        return;
      }

      let verifiedServerTime = Date.now();
      if (!isSimulationMode) {
        try {
          const timeRes = await apiFetch('/api/time');
          if (timeRes.ok) {
            const timeData = await timeRes.json();
            if (timeData?.serverTime) {
              verifiedServerTime = new Date(timeData.serverTime).getTime();
            }
          }
        } catch (e) {
          console.warn("Could not fetch server time, using local clock as fallback:", e);
        }
      } else {
        verifiedServerTime = new Date(simulatedDate).getTime();
      }

      const matchedMap = new Map(currentMatches.map(m => [m.id, m]));
      const updatedPredictions = [...predictions];
      const skippedMatches: string[] = [];

      predictions.forEach((p, index) => {
        const match = matchedMap.get(p.matchId) as any;
        if (match) {
          const isCurrentlyLocked = getIsMatchLocked(match, verifiedServerTime);
          if (isCurrentlyLocked && !isSuperAdmin) {
            const original = dbPredictionsRef.current.find(orig => orig.matchId === p.matchId);
            const hasBeenModified = !original || original.homeScore !== p.homeScore || original.awayScore !== p.awayScore;
            
            if (hasBeenModified) {
              updatedPredictions[index] = original || { matchId: p.matchId, homeScore: null, awayScore: null };
              skippedMatches.push(`${match.homeTeamName} vs ${match.awayTeamName}`);
            }
          }
        }
      });

      const isJornada0LockedReal = (() => {
        const comp = activeLeague?.competition || 'WC';
        const targetMatchday = comp === 'CL' ? 11 : 5;
        const targetMatch = currentMatches.find(m => m.matchday === targetMatchday) || MATCHES.find(m => m.matchday === targetMatchday);
        if (!targetMatch) return false;
        return isSimulationMode
          ? new Date(targetMatch.date) < new Date(simulatedDate)
          : new Date(targetMatch.date).getTime() < verifiedServerTime;
      })();

      let finalChampion = championPrediction;
      let finalRunnerUp = runnerUpPrediction;
      let finalThirdPlace = thirdPlacePrediction;
      let finalScorer = scorerPrediction;
      let finalBestPlayer = bestPlayerPrediction;
      let finalBestGoalkeeper = bestGoalkeeperPrediction;
      let extraPredictionsSkipped = false;

      if (isJornada0LockedReal && !isSuperAdmin) {
        const champModified = JSON.stringify(championPrediction) !== JSON.stringify(dbChampionPredictionRef.current);
        const runnerModified = JSON.stringify(runnerUpPrediction) !== JSON.stringify(dbRunnerUpPredictionRef.current);
        const thirdModified = JSON.stringify(thirdPlacePrediction) !== JSON.stringify(dbThirdPlacePredictionRef.current);
        const scorerModified = JSON.stringify(scorerPrediction) !== JSON.stringify(dbScorerPredictionRef.current);
        const playerModified = JSON.stringify(bestPlayerPrediction) !== JSON.stringify(dbBestPlayerPredictionRef.current);
        const goalkeeperModified = JSON.stringify(bestGoalkeeperPrediction) !== JSON.stringify(dbBestGoalkeeperPredictionRef.current);

        if (champModified || runnerModified || thirdModified || scorerModified || playerModified || goalkeeperModified) {
          finalChampion = dbChampionPredictionRef.current;
          finalRunnerUp = dbRunnerUpPredictionRef.current;
          finalThirdPlace = dbThirdPlacePredictionRef.current;
          finalScorer = dbScorerPredictionRef.current;
          finalBestPlayer = dbBestPlayerPredictionRef.current;
          finalBestGoalkeeper = dbBestGoalkeeperPredictionRef.current;
          extraPredictionsSkipped = true;
        }
      }

      if (user || (activeParticipantId && unlockedParticipants[activeParticipantId])) {
        const targetId = activeParticipantId || (user ? user.uid : null);
        if (!targetId) return;
        const batch = writeBatch(db);

        updatedPredictions.forEach(p => {
          const predictionRef = doc(db, 'users', targetId, 'predictions', p.matchId);
          batch.set(predictionRef, {
            ...p,
            updatedAt: new Date().toISOString(),
            appVersion: APP_VERSION
          }, { merge: true });
        });

        if (finalChampion) {
          const predictionRef = doc(db, 'users', targetId, 'predictions', 'world_champion');
          batch.set(predictionRef, {
            ...finalChampion,
            updatedAt: new Date().toISOString(),
            appVersion: APP_VERSION
          }, { merge: true });
        }

        if (finalRunnerUp) {
          const predictionRef = doc(db, 'users', targetId, 'predictions', 'runner_up');
          batch.set(predictionRef, {
            ...finalRunnerUp,
            updatedAt: new Date().toISOString(),
            appVersion: APP_VERSION
          }, { merge: true });
        }

        if (finalThirdPlace) {
          const predictionRef = doc(db, 'users', targetId, 'predictions', 'third_place');
          batch.set(predictionRef, {
            ...finalThirdPlace,
            updatedAt: new Date().toISOString(),
            appVersion: APP_VERSION
          }, { merge: true });
        }

        if (finalScorer) {
          const predictionRef = doc(db, 'users', targetId, 'predictions', 'top_scorer');
          batch.set(predictionRef, {
            ...finalScorer,
            updatedAt: new Date().toISOString(),
            appVersion: APP_VERSION
          }, { merge: true });
        }

        if (finalBestPlayer) {
          const predictionRef = doc(db, 'users', targetId, 'predictions', 'best_player');
          batch.set(predictionRef, {
            ...finalBestPlayer,
            updatedAt: new Date().toISOString(),
            appVersion: APP_VERSION
          }, { merge: true });
        }

        if (finalBestGoalkeeper) {
          const predictionRef = doc(db, 'users', targetId, 'predictions', 'best_goalkeeper');
          batch.set(predictionRef, {
            ...finalBestGoalkeeper,
            updatedAt: new Date().toISOString(),
            appVersion: APP_VERSION
          }, { merge: true });
        }

        const { totalPoints, correctResults, correctWinners, extraPoints } = calculateUserPoints(updatedPredictions, activeLeague?.competition);
        const otherPts = activeLeague?.configType === 'B' ? localOtherExtraPoints : 0;
        
        const userRef = doc(db, 'users', targetId);
        const userUpdateObj: any = {
          totalPoints: totalPoints + otherPts,
          correctResults,
          correctWinners,
          extraPoints,
          lastUpdatedAt: new Date().toISOString(),
          appVersion: APP_VERSION
        };

        if (activeLeague?.configType === 'B') {
          userUpdateObj.otherExtraPoints = localOtherExtraPoints;
        }

        batch.set(userRef, userUpdateObj, { merge: true });

        await batch.commit();
      }
      
      setPredictions(updatedPredictions);
      setChampionPrediction(finalChampion);
      setRunnerUpPrediction(finalRunnerUp);
      setThirdPlacePrediction(finalThirdPlace);
      setScorerPrediction(finalScorer);
      setBestPlayerPrediction(finalBestPlayer);
      setBestGoalkeeperPrediction(finalBestGoalkeeper);

      dbPredictionsRef.current = updatedPredictions;
      dbChampionPredictionRef.current = finalChampion;
      dbRunnerUpPredictionRef.current = finalRunnerUp;
      dbThirdPlacePredictionRef.current = finalThirdPlace;
      dbScorerPredictionRef.current = finalScorer;
      dbBestPlayerPredictionRef.current = finalBestPlayer;
      dbBestGoalkeeperPredictionRef.current = finalBestGoalkeeper;
      dbOtherExtraPointsRef.current = localOtherExtraPoints;

      localStorage.setItem('wc_predictions', JSON.stringify(updatedPredictions));
      if (finalChampion) localStorage.setItem('wc_champion_prediction', JSON.stringify(finalChampion));
      if (finalRunnerUp) localStorage.setItem('wc_runner_up_prediction', JSON.stringify(finalRunnerUp));
      if (finalThirdPlace) localStorage.setItem('wc_third_place_prediction', JSON.stringify(finalThirdPlace));
      if (finalScorer) localStorage.setItem('wc_scorer_prediction', JSON.stringify(finalScorer));
      if (finalBestPlayer) localStorage.setItem('wc_best_player_prediction', JSON.stringify(finalBestPlayer));
      if (finalBestGoalkeeper) localStorage.setItem('wc_best_goalkeeper_prediction', JSON.stringify(finalBestGoalkeeper));
      
      setHasUnsavedChanges(false);

      if (skippedMatches.length > 0 || extraPredictionsSkipped) {
        let warningMsg = "Algunos cambios no se guardaron debido a que el plazo ya cerró para:";
        if (skippedMatches.length > 0) {
          warningMsg += `\n• Partidos ya iniciados: ${skippedMatches.join(", ")}`;
        }
        if (extraPredictionsSkipped) {
          warningMsg += `\n• Predicciones de Puntos Extra (Eliminación directa iniciada)`;
        }
        toast.error(
          <div className="text-left space-y-1">
            <span className="font-bold block">{warningMsg}</span>
            <span className="text-[10px] opacity-80 block">Los demás pronósticos fueron guardados exitosamente.</span>
          </div>,
          { duration: 8000 }
        );
      } else {
        toast.success('Cambios guardados correctamente');
      }
    } catch (error: any) {
      console.error("Error saving predictions:", error);
      const errMsg = error && error.message ? error.message : String(error);
      toast.error('Error al guardar las predicciones: ' + errMsg, { duration: 6000 });
    } finally {
      setIsSyncing(false);
    }
  };

  const verifyLatestVersion = async (): Promise<boolean> => {
    const isDev = (import.meta as any).env.DEV || 
                  window.location.hostname === 'localhost' || 
                  window.location.hostname.includes('ais-dev');
    if (isDev) return true;

    try {
      const currentClientVersion = APP_VERSION as string;
      const res = await fetch('/api/version');
      if (res.ok) {
        const data = await res.json();
        if (data && data.version) {
          if (currentClientVersion !== 'dev' && data.version !== 'dev' && currentClientVersion !== data.version) {
            setNewVersionAvailable(true);
            return false;
          }
        }
      }
    } catch (err) {
      console.warn("Verify latest version check failed:", err);
    }
    return true;
  };

  const handleContactSubmit = async (e: any) => {
    e.preventDefault();
    setContactErrorMsg('');
    
    // Client-side validations
    if (!contactName.trim()) {
      setContactErrorMsg('Por favor ingresa tu nombre.');
      return;
    }
    if (!contactEmail.trim() || !contactEmail.includes('@') || !contactEmail.includes('.')) {
      setContactErrorMsg('Por favor ingresa un correo electrónico válido.');
      return;
    }
    if (!contactPhone.trim()) {
      setContactErrorMsg('Por favor ingresa tu número de teléfono.');
      return;
    }

    setContactLoading(true);

    try {
      // 1. Guardar de forma robusta en la base de datos Firestore (Cloud Backup)
      const randomPart = Math.random().toString(36).substring(2, 8);
      const requestId = 'cr_' + Date.now().toString() + '_' + randomPart;

      try {
        await setDoc(doc(db, 'contactRequests', requestId), {
          id: requestId,
          name: contactName.trim(),
          email: contactEmail.trim(),
          phone: contactPhone.trim(),
          message: contactMessage.trim(),
          createdAt: new Date().toISOString()
        });
      } catch (dbErr) {
        console.warn("Firestore backup for contactRequest failed, proceeding with server-side email trigger:", dbErr);
      }

      // 2. Enviar al backend vía HTTP POST (que simula el correo de forma real con logs y backup JSON)
      const response = await apiFetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          phone: contactPhone.trim(),
          message: contactMessage.trim(),
        }),
      });

      const resData = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(resData.error || 'Error de procesamiento en el servidor.');
      }

      // Éxito total
      setContactSuccess(true);
      toast.success('¡Solicitud de contacto enviada con éxito!');

      if (resData.emailWarning) {
        console.warn('Resend email warning:', resData.emailWarning);
        toast.info(`Aviso de correo: ${resData.emailWarning}`, { duration: 8000 });
      }
      
      // Limpiar campos
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactMessage('');
    } catch (err: any) {
      console.error('Error submitting contact form:', err);
      setContactErrorMsg(err?.message || 'Hubo un problema al procesar tu solicitud. Por favor intenta de nuevo.');
      toast.error('Error al enviar la solicitud de contacto.');
    } finally {
      setContactLoading(false);
    }
  };

  const handleProtectedAction = async (action: () => void) => {
    const isUpToDate = await verifyLatestVersion();
    if (!isUpToDate) return;

    if (hasUnsavedChanges) {
      setPendingNavigation(() => action);
      setIsUnsavedChangesModalOpen(true);
    } else {
      action();
    }
  };

  const handleKeepEditing = () => {
    setIsUnsavedChangesModalOpen(false);
    setPendingNavigation(null);
  };

  const handleDiscardAndNavigate = () => {
    // Revert local state to the clean database backed up values
    setPredictions(dbPredictionsRef.current);
    setChampionPrediction(dbChampionPredictionRef.current);
    setRunnerUpPrediction(dbRunnerUpPredictionRef.current);
    setThirdPlacePrediction(dbThirdPlacePredictionRef.current);
    setScorerPrediction(dbScorerPredictionRef.current);
    setBestPlayerPrediction(dbBestPlayerPredictionRef.current);
    setBestGoalkeeperPrediction(dbBestGoalkeeperPredictionRef.current);
    setLocalOtherExtraPoints(dbOtherExtraPointsRef.current);

    setHasUnsavedChanges(false);
    if (pendingNavigation) {
      pendingNavigation();
    }
    setIsUnsavedChangesModalOpen(false);
    setPendingNavigation(null);
  };

  const handleAddParticipant = async () => {
    if (!selectedLeagueId) return;
    const name = newParticipantName.trim();
    if (!name) {
      toast.error('El nombre del participante es obligatorio');
      return;
    }
    if (name.length > 8) {
      toast.error('El nombre del participante no puede tener más de 8 caracteres');
      return;
    }

    try {
      const participantId = `p_${selectedLeagueId}_${Date.now()}`;
      const userRef = doc(db, 'users', participantId);
      
      // Crear perfil del participante (con código de acceso autogenerado)
      await setDoc(userRef, {
        uid: participantId,
        displayName: name,
        email: '',
        searchName: name.toLowerCase(),
        searchEmail: '',
        photoURL: getAvatarForUser(name),
        totalPoints: 0,
        correctResults: 0,
        correctWinners: 0,
        leagueId: selectedLeagueId,
        isParticipant: true,
        accessCode: Math.floor(10000 + Math.random() * 90000).toString(),
        appVersion: APP_VERSION
      });

      // Agregar a memberUids de la liga/quiniela
      const leagueRef = doc(db, 'leagues', selectedLeagueId);
      await updateDoc(leagueRef, {
        memberUids: arrayUnion(participantId)
      });

      setNewParticipantName('');
      setIsAddingParticipant(false);
      setActiveParticipantId(participantId);
      setPredictionsEditMode(true);
      toast.success(`Participante "${name}" registrado con éxito`);
    } catch (error) {
      console.error("Error adding participant:", error);
      handleFirestoreError(error, OperationType.CREATE, 'users');
    }
  };

  const handleCopyAccessCode = async (participant: any) => {
    let code = participant.accessCode;
    if (!code) {
      code = Math.floor(10000 + Math.random() * 90000).toString();
      try {
        await updateDoc(doc(db, 'users', participant.uid), {
          accessCode: code,
          appVersion: APP_VERSION
        });
      } catch (error) {
        console.error("Error generating/saving code dynamically:", error);
      }
    }

    const message = `Hola ${participant.displayName || ''},

Esta es la información para ingresar a tu Quiniela.

Ingresa a la página: https://2026quiniela.netlify.app/
Código de Quiniela: ${selectedLeagueId || ''}
Clave de Usuario: ${code}

Recuerda que la clave de usuario es secreta. ¡No la compartas!`;

    try {
      await navigator.clipboard.writeText(message);
      toast.success(`Información copiada al portapapeles con éxito`);
    } catch (err) {
      console.warn("Clipboard copy fallback:", err);
      toast.success(`Clave de usuario: ${code}`);
    }
  };

  const handleVerifyPin = () => {
    if (!pinModalTargetId) return;
    const participant = leaderboard.find(p => p.uid === pinModalTargetId) || participants.find(p => p.uid === pinModalTargetId);
    if (!participant) {
      toast.error("No se pudo encontrar al participante");
      return;
    }

    const correctCode = participant.accessCode;
    if (!correctCode) {
      toast.error("Este participante no tiene una clave asignada. Solicita tu clave al administrador.");
      return;
    }

    if (pinInput.trim() === correctCode) {
      setUnlockedParticipants(prev => ({
        ...prev,
        [pinModalTargetId]: true
      }));
      setPredictionsEditMode(true);
      setPredictionsReadOnly(false);
      setActiveParticipantId(pinModalTargetId);
      setIsPinModalOpen(false);
      setPinInput('');
      toast.success("¡Acceso concedido! Ahora puedes editar tus pronósticos.");
      
      const hasSeenSaveWarn = localStorage.getItem(`has_seen_save_warn_${pinModalTargetId}`);
      if (!hasSeenSaveWarn) {
        setIsSaveWarningOpen(true);
      }
    } else {
      toast.error("Clave de 5 dígitos incorrecta. Solicita tu clave al administrador.");
    }
  };

  const handleSaveNewCode = async (targetUid: string) => {
    const trimmedVal = editingCodeValue.trim();
    if (trimmedVal.length !== 5) {
      toast.error("La clave debe tener exactamente 5 dígitos");
      return;
    }
    if (!/^\d+$/.test(trimmedVal)) {
      toast.error("La clave de seguridad debe contener solo números");
      return;
    }

    try {
      await updateDoc(doc(db, 'users', targetUid), {
        accessCode: trimmedVal,
        appVersion: APP_VERSION
      });
      setUnlockedParticipants(prev => ({
        ...prev,
        [targetUid]: true
      }));

      setIsEditingCode(false);
      setEditingCodeTargetId(null);
      toast.success("Clave de acceso actualizada");
    } catch (error) {
      console.error("Error saving new access code:", error);
      toast.error("Error al actualizar la clave de acceso");
    }
  };

  const handleSaveProfileChanges = async () => {
    if (!activeParticipantId) return;
    const nameVal = modalProfileName.trim().toUpperCase();
    const codeVal = modalProfileCode.trim();

    if (!nameVal) {
      toast.error("El nombre no puede estar vacío");
      return;
    }
    if (nameVal.length > 8) {
      toast.error("El nombre no puede superar los 8 caracteres");
      return;
    }
    if (codeVal.length !== 5) {
      toast.error("La clave de seguridad debe tener exactamente 5 dígitos");
      return;
    }
    if (!/^\d+$/.test(codeVal)) {
      toast.error("La clave de seguridad debe contener solo números");
      return;
    }

    try {
      await updateDoc(doc(db, 'users', activeParticipantId), {
        displayName: nameVal,
        accessCode: codeVal,
        appVersion: APP_VERSION
      });
      setUnlockedParticipants(prev => ({
        ...prev,
        [activeParticipantId]: true
      }));
      setIsProfileModalOpen(false);
      toast.success("Perfil actualizado correctamente");
    } catch (error) {
      console.error("Error saving profile changes:", error);
      toast.error("Error al actualizar el perfil");
    }
  };

  const handleDeleteParticipant = async (participantId: string, participantName: string, skipConfirm: boolean = false) => {
    if (!selectedLeagueId) return;
    if (!skipConfirm && !confirm(`¿Estás seguro de que deseas eliminar al participante "${participantName}"? Se borrarán todos sus marcadores y datos.`)) {
      return;
    }

    try {
      // 1. Eliminar predicciones del participante
      const predictionsRef = collection(db, 'users', participantId, 'predictions');
      const predSnapshot = await getDocs(predictionsRef);
      const batch = writeBatch(db);
      
      predSnapshot.docs.forEach(doc => {
        batch.delete(doc.ref);
      });
      
      // 2. Eliminar el documento de usuario/participante
      batch.delete(doc(db, 'users', participantId));

      // 3. Remover de la liga/quiniela
      const leagueRef = doc(db, 'leagues', selectedLeagueId);
      batch.update(leagueRef, {
        memberUids: arrayRemove(participantId)
      });

      await batch.commit();
      
      if (activeParticipantId === participantId) {
        setActiveParticipantId(null);
      }
      setActiveTab('leaderboard');
      setPredictionsEditMode(false);
      toast.success(`Participante "${participantName}" eliminado correctamente`);
    } catch (error) {
      console.error("Error deleting participant:", error);
      handleFirestoreError(error, OperationType.DELETE, `users/${participantId}`);
    }
  };

  const resetPredictions = async () => {
    if (confirm('¿Estás seguro de que quieres reiniciar todas tus predicciones?')) {
      const empty = currentMatches.map(m => ({ matchId: m.id, homeScore: null, awayScore: null }));
      setPredictions(empty);
      setHasUnsavedChanges(true);
      
      if (user) {
        // In a real app, we might want to delete the collection docs
        // For simplicity here, we just reset local state and user will have to overwrite
        toast.success('Predicciones reiniciadas localmente. Guarda para sincronizar.');
      } else {
        toast.success('Predicciones reiniciadas');
      }
    }
  };

  const handleShare = () => {
    const text = `¡Mira mi quiniela para el Mundial 2026! He predicho ${predictions.filter(p => p.homeScore !== null && p.awayScore !== null).length} partidos.`;
    navigator.clipboard.writeText(text).then(() => {
      toast.success('¡Enlace copiado al portapapeles!');
    }).catch(() => {
      toast.error('No se pudo copiar el enlace');
    });
  };

  const groups = useMemo(() => {
    return Array.from(new Set(currentTeams.map(t => t.group).filter(g => g && g.length === 1))).sort();
  }, [currentTeams]);

  const matchdays = useMemo(() => {
    const days = Array.from(new Set<number>(currentMatches.map(m => Number(m.matchday) || 1))).sort((a, b) => a - b);
    const comp = activeLeague?.competition || 'WC';
    const splitIndex = comp === 'CL' ? 11 : 5; // right before Round of 16 (Octavos)
    const before = days.filter(d => d < splitIndex);
    const after = days.filter(d => d >= splitIndex);
    return [...before, 0, ...after];
  }, [currentMatches, activeLeague?.competition]);

  const isJornada0Locked = useMemo(() => {
    const comp = activeLeague?.competition || 'WC';
    const targetMatchday = comp === 'CL' ? 11 : 5; // lock at start of Round of 16 (Octavos)
    const targetMatch = currentMatches.find(m => m.matchday === targetMatchday) || MATCHES.find(m => m.matchday === targetMatchday);
    if (!targetMatch) return false;
    return isSimulationMode
      ? new Date(targetMatch.date) < new Date(simulatedDate)
      : new Date(targetMatch.date) < new Date() || (targetMatch.status && !['SCHEDULED', 'TIMED'].includes(targetMatch.status));
  }, [currentMatches, isSimulationMode, simulatedDate, activeLeague?.competition]);

  const isCensoredForActive = useMemo(() => {
    if (!activeParticipantId) return false;
    return !isApprovedAdmin && !unlockedParticipants[activeParticipantId];
  }, [activeParticipantId, isApprovedAdmin, unlockedParticipants]);

  const isJornada0Censored = useMemo(() => {
    return isCensoredForActive && !isJornada0Locked;
  }, [isCensoredForActive, isJornada0Locked]);

  const getMatchdayLabel = (day: number) => {
    if (day === 0) return 'PTS Extra';
    const comp = activeLeague?.competition || 'WC';
    if (comp === 'WC') {
      if (day <= 3) return `Jornada ${day}`;
      if (day === 4) return 'Dieciseisavos';
      if (day === 5) return 'Octavos';
      if (day === 6) return 'Cuartos';
      if (day === 7) return 'Semis';
      if (day === 8) return 'Final';
      return `Fase ${day}`;
    } else {
      // Champions League
      if (day <= 8) return `Jornada ${day}`;
      if (day === 9) return 'Play-off (Ida)';
      if (day === 10) return 'Play-off (Vuelta)';
      if (day === 11) return 'Octavos (Ida)';
      if (day === 12) return 'Octavos (Vuelta)';
      if (day === 13) return 'Cuartos (Ida)';
      if (day === 14) return 'Cuartos (Vuelta)';
      if (day === 15) return 'Semis (Ida)';
      if (day === 16) return 'Semis (Vuelta)';
      if (day === 17) return 'Gran Final';
      return `Ronda ${day}`;
    }
  };

  const getGroupNameLabel = (groupName: string) => {
    if (!groupName) return '';
    if (groupName.length === 1) return `Grupo ${groupName}`;
    if (groupName === 'LEAGUE_STAGE') return 'Fase de Liga';
    const translations: Record<string, string> = {
      'ROUND_OF_16': 'Octavos de Final',
      'QUARTER_FINALS': 'Cuartos de Final',
      'SEMI_FINALS': 'Semifinales',
      'FINAL': 'Gran Final',
      'LAST_32': 'Dieciseisavos de Final',
      'LAST_16': 'Octavos de Final',
      'KNOCKOUT_STAGE_PLAY_OFFS': 'Play-offs',
      'THIRD_PLACE': 'Partido por el Tercer Lugar',
      'Tercer Lugar': 'Partido por el Tercer Lugar'
    };
    return translations[groupName] || groupName;
  };

  const currentMatchday = useMemo(() => {
    const unfinished = currentMatches.find(m => {
      const isFinished = isSimulationMode
        ? new Date(m.date) < new Date(simulatedDate)
        : (['FINISHED', 'FT', 'AWARDED'].includes(m.status || '') || new Date(m.date) < new Date(Date.now() - 210 * 60 * 1000)); // 3.5 hours fallback
      return !isFinished;
    });
    return unfinished?.matchday || matchdays[0];
  }, [currentMatches, isSimulationMode, simulatedDate, matchdays]);

  const getIsMatchLocked = useCallback((match: any, customTime?: number) => {
    const defaultLock = isSimulationMode 
      ? new Date(match.date) < new Date(simulatedDate)
      : (customTime !== undefined 
          ? new Date(match.date) < new Date(customTime)
          : new Date(match.date) < new Date()) || (match.status && !['SCHEDULED', 'TIMED'].includes(match.status));

    const matchdayNum = Number(match.matchday);

    if (activeLeague?.configType === 'C') {
      return defaultLock;
    }

    if (activeLeague?.configType === 'B') {
      if (matchdayNum && [1, 2, 3].includes(matchdayNum)) {
        const j1Matches = currentMatches.filter(m => Number(m.matchday) === 1);
        if (j1Matches.length > 0) {
          const j1Times = j1Matches.map(m => new Date(m.date).getTime()).filter(t => !isNaN(t));
          const earliestJ1Time = j1Times.length > 0 ? Math.min(...j1Times) : 0;
          const nowTime = customTime !== undefined 
            ? customTime 
            : (isSimulationMode ? new Date(simulatedDate).getTime() : nowTimeState);
          if (earliestJ1Time && earliestJ1Time < nowTime) {
            return true;
          }
        }
      } else if (matchdayNum) {
        const matchdayMatches = currentMatches.filter(m => Number(m.matchday) === matchdayNum);
        if (matchdayMatches.length > 0) {
          const mTimes = matchdayMatches.map(m => new Date(m.date).getTime()).filter(t => !isNaN(t));
          const earliestTime = mTimes.length > 0 ? Math.min(...mTimes) : 0;
          const nowTime = customTime !== undefined 
            ? customTime 
            : (isSimulationMode ? new Date(simulatedDate).getTime() : nowTimeState);
          if (earliestTime && earliestTime < nowTime) {
            return true;
          }
        }
      }
      return defaultLock;
    }

    // Default or Option A (locks matchday by earliest match of that matchday):
    if (matchdayNum) {
      const matchdayMatches = currentMatches.filter(m => Number(m.matchday) === matchdayNum);
      if (matchdayMatches.length > 0) {
        const mTimes = matchdayMatches.map(m => new Date(m.date).getTime()).filter(t => !isNaN(t));
        const earliestTime = mTimes.length > 0 ? Math.min(...mTimes) : 0;
        const nowTime = customTime !== undefined 
          ? customTime 
          : (isSimulationMode ? new Date(simulatedDate).getTime() : nowTimeState);
        if (earliestTime && earliestTime < nowTime) {
          return true;
        }
      }
    }

    return defaultLock;
  }, [activeLeague, isSimulationMode, simulatedDate, currentMatches, nowTimeState]);

  const [viewingMatchday, setViewingMatchday] = useState<number>(1);

  // Sync viewing matchday with current matchday on load or mode switch
  useEffect(() => {
    if (currentMatchday && !predictionsEditMode) {
      const comp = activeLeague?.competition || 'WC';
      const targetMatchday = comp === 'CL' ? 11 : 5;
      if (currentMatchday === targetMatchday && !isJornada0Locked) {
        setViewingMatchday(0);
      } else {
        setViewingMatchday(currentMatchday);
      }
    }
  }, [currentMatchday, predictionsEditMode, activeLeague?.competition, isJornada0Locked]);

  // Scroll to top of the viewport when changing matchdays
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    if (document.body) {
      document.body.scrollTop = 0;
    }
  }, [viewingMatchday]);

  const allGroupStandings = useMemo(() => {
    return groups.map(group => {
      const groupTeams = currentTeams.filter(t => t.group === group);
      const groupMatches = currentMatches.filter(m => m.group === group);
      const groupPredictions = predictions.filter(p => groupMatches.some(m => m.id === p.matchId));
      return {
        group,
        standings: calculateStandings(groupTeams, groupMatches, groupPredictions)
      };
    });
  }, [predictions, currentTeams, currentMatches]);

  const getTimeUntilPhase = (day: number) => {
    if (day === 0) {
      const comp = activeLeague?.competition || 'WC';
      const targetMatchday = comp === 'CL' ? 11 : 5;
      const targetMatch = currentMatches.find(m => m.matchday === targetMatchday) || currentMatches.find(m => m.matchday === 1);
      if (!targetMatch) return "No disponible";
      const earliestTime = new Date(targetMatch.date).getTime();
      const nowTime = isSimulationMode ? new Date(simulatedDate).getTime() : nowTimeState;
      const diffMs = earliestTime - nowTime;
      if (diffMs <= 0) return "Plazo Cerrado";
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHours = Math.floor(diffMin / 60);
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ${diffHours % 24}h ${diffMin % 60}m`;
    }

    let targetDay = Number(day);
    if (activeLeague?.configType === 'B' && [1, 2, 3].includes(targetDay)) {
      targetDay = 1;
    }

    const dayMatches = currentMatches.filter(m => Number(m.matchday) === targetDay);
    if (dayMatches.length === 0) return "No disponible";
    
    const dates = dayMatches.map(m => new Date(m.date).getTime()).filter(t => !isNaN(t));
    if (dates.length === 0) return "No disponible";
    
    const nowTime = isSimulationMode ? new Date(simulatedDate).getTime() : nowTimeState;

    if (activeLeague?.configType === 'C') {
      const upcomingDates = dates.filter(t => t > nowTime);
      if (upcomingDates.length === 0) {
        return "Fase Iniciada";
      }
      const earliestTime = Math.min(...upcomingDates);
      const diffMs = earliestTime - nowTime;
      
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHours = Math.floor(diffMin / 60);
      const diffDays = Math.floor(diffHours / 24);
      
      const remainingHours = diffHours % 24;
      const remainingMinutes = diffMin % 60;
      
      if (diffDays > 0) {
        return `${diffDays}D ${remainingHours}H ${remainingMinutes}M`;
      } else if (remainingHours > 0) {
        return `${remainingHours}H ${remainingMinutes}M`;
      } else {
        return `${remainingMinutes}M`;
      }
    }
    
    const earliestTime = Math.min(...dates);
    const diffMs = earliestTime - nowTime;
    if (diffMs <= 0) {
      return activeLeague?.configType === 'B' && [1, 2, 3].includes(Number(day)) ? "Plazo Cerrado" : "Fase Iniciada";
    }
    
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    const remainingHours = diffHours % 24;
    const remainingMinutes = diffMin % 60;
    
    if (diffDays > 0) {
      return `${diffDays}D ${remainingHours}H ${remainingMinutes}M`;
    } else if (remainingHours > 0) {
      return `${remainingHours}H ${remainingMinutes}M`;
    } else {
      return `${remainingMinutes}M`;
    }
  };

  const formatDbLastUpdated = (isoString: string | null) => {
    if (!isoString) return "BASE LOCAL (Cargando...)";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return "BASE LOCAL (2026)";
      
      const pad = (n: number) => n.toString().padStart(2, '0');
      const day = pad(d.getDate());
      const month = pad(d.getMonth() + 1);
      const year = d.getFullYear();
      const hours = pad(d.getHours());
      const minutes = pad(d.getMinutes());
      
      return `BASE LOCAL (${day}/${month}/${year} ${hours}:${minutes})`;
    } catch (e) {
      return "BASE LOCAL (2026)";
    }
  };



  if (!isAuthReady || (user && isAdminConfigLoading)) {
    return (
      <div className="min-h-screen bg-[#09090b] flex flex-col items-center justify-center space-y-4">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary"></div>
        <p className="text-[11px] uppercase font-black tracking-widest text-muted-foreground animate-pulse">Iniciando sesión segura...</p>
      </div>
    );
  }

  if (isRestrictedSession) {
    // Determine which restricted UI card to show
    let statusHeading = "Solicitud en Proceso";
    let statusDescription = "Tu solicitud de acceso para el correo electrónico está actualmente en revisión por el Súper Administrador.";
    let statusExtra = "Recibirás acceso automáticamente en el sistema una vez que sea aprobada por un súper admin. ¡Vuelve a intentarlo pronto!";
    let showCongrats = false;
    let showRejected = false;
    let showJustSubmitted = false;

    if (currentUserRequest && currentUserRequest.status === 'approved' && !currentUserRequest.notified) {
      showCongrats = true;
      statusHeading = "¡Felicidades por tu Aprobación!";
      statusDescription = "Tu solicitud de acceso para ser Administrador ha sido formalmente aprobada por el Súper Administrador.";
      statusExtra = "¡Bienvenido! Ahora tienes permitido ingresar, crear tus propias ligas de quiniela, agregar participantes y actualizar marcadores.";
    } else if (currentUserRequest && currentUserRequest.status === 'rejected') {
      showRejected = true;
      statusHeading = "Solicitud Denegada / Revocada";
      statusDescription = "Lamentablemente, la solicitud de acceso para tu cuenta fue rechazada o revocada por el Súper Administrador.";
      statusExtra = "";
    } else if (justRequestedInSession) {
      showJustSubmitted = true;
      statusHeading = "¡Solicitud Enviada con éxito!";
      statusDescription = "Se ha enviado una solicitud de acceso al Súper Administrador para el correo electrónico:";
      statusExtra = "El Súper Administrador revisará tus detalles para aprobar tus permisos de Administrador de Ligas.";
    }

    return (
      <div className="min-h-screen bg-[#09090b] text-foreground flex flex-col items-center justify-center p-4 selection:bg-primary selection:text-primary-foreground">
        {/* Isolated aesthetic workspace header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-black leading-none uppercase tracking-tight">
            <span className="text-purple">Qui</span>
            <span className="text-primary drop-shadow-[0_0_15px_rgba(237,28,36,0.3)] animate-pulse">Mela</span>
          </h1>
          <p className="text-[9px] text-[#71717a] uppercase font-black tracking-widest mt-2 leading-none">Sistema Administrativo Cerrado</p>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md bg-[#18181b]/50 border border-[#27272a] p-6 sm:p-8 space-y-6 backdrop-blur-sm"
        >
          <div className="space-y-6 text-center">
            {showCongrats ? (
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-500/10 border-2 border-emerald-500 text-emerald-500 animate-bounce">
                <Trophy className="w-7 h-7" />
              </div>
            ) : showRejected ? (
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 text-red-500">
                <UserMinus className="w-6 h-6" />
              </div>
            ) : showJustSubmitted ? (
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 border border-primary/20 text-primary">
                <Check className="w-6 h-6 animate-pulse" />
              </div>
            ) : (
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-500">
                <FlaskConical className="w-6 h-6 animate-pulse animate-spin" style={{ animationDuration: '3s' }} />
              </div>
            )}

            <div className="space-y-2">
              {showCongrats && (
                <span className="text-[9px] bg-emerald-500/10 text-emerald-500 px-2.5 py-0.5 font-bold uppercase tracking-widest border border-emerald-500/20 rounded-none inline-block mb-1">
                  Acceso Aprobado de Ligas
                </span>
              )}
              <h2 className="text-xl font-black uppercase tracking-tight text-foreground">{statusHeading}</h2>
              <p className="text-xs text-[#a1a1aa] font-medium leading-relaxed">
                {statusDescription}
              </p>
              
              <div className="bg-[#09090b]/40 border border-[#27272a]/50 p-2.5 text-center mt-2">
                <span className="text-primary font-mono text-xs select-all font-semibold tracking-wide lowercase block">{user?.email}</span>
              </div>
            </div>

            {statusExtra && (
              <div className="bg-[#18181b]/20 border border-[#27272a]/40 p-4 text-[10px] uppercase font-bold text-[#a1a1aa] leading-relaxed">
                {statusExtra}
              </div>
            )}

            <div className="pt-2 space-y-3">
              {showCongrats ? (
                <Button
                  onClick={async () => {
                    try {
                      // Mark request as notified to grant full access
                      await updateDoc(doc(db, 'adminRequests', user.uid), {
                        notified: true
                      });
                      toast.success('¡Bienvenido Acceso Autorizado!');
                    } catch (e) {
                      console.error("Error transitioning approved user:", e);
                    }
                  }}
                  className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black uppercase tracking-widest rounded-none shadow-lg shadow-emerald-950/20"
                >
                  Ingresar al Panel de Administrador
                </Button>
              ) : null}

              <Button
                variant={showCongrats ? "outline" : "default"}
                onClick={handleLogout}
                className={showCongrats 
                  ? "w-full h-11 text-[10px] font-black uppercase tracking-widest rounded-none border-[#27272a] hover:bg-[#18181b] text-[#a1a1aa]" 
                  : "w-full h-11 bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none"
                }
              >
                {showCongrats ? "Cerrar Sesión (Cambiar Cuenta)" : "Salir / Cerrar Sesión"}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background font-sans text-foreground selection:bg-primary selection:text-primary-foreground">
      {isQuotaExceeded && (
        <div className="bg-red-950/75 border-b border-red-500/40 text-[11px] sm:text-xs text-red-200 py-2.5 sm:py-3 px-4 shadow-[0_4px_20px_rgba(239,68,68,.2)] relative z-[99999] backdrop-blur-sm animate-in fade-in slide-in-from-top-4 duration-250">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-center md:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-red-400 shrink-0">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping inline-block" />
                ⚠️ Alerta de Cuota Firestore:
              </div>
              <span>
                La base de datos se encuentra temporalmente en pausa por límite diario de lectura. Si ya activaste el plan <strong>Pay-As-You-Go/Blaze</strong>, por favor recarga la página para refrescar la conexión con la nueva tarifa ampliada.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  setIsQuotaExceeded(false);
                  window.location.reload();
                }}
                className="px-3 py-1 bg-red-500 hover:bg-red-600 text-white font-bold uppercase text-[10px] tracking-wider transition-colors cursor-pointer"
              >
                🔄 Recargar Aplicación
              </button>
              <button
                onClick={() => setIsQuotaExceeded(false)}
                className="px-2 py-1 bg-white/10 hover:bg-white/20 text-white font-bold uppercase text-[10px] tracking-wider transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
      {newVersionAvailable && (
        <div className="fixed inset-0 bg-background/95 backdrop-blur-md z-[99999] flex items-center justify-center p-4 select-none">
          <div className="bg-card border border-border max-w-md w-full p-8 shadow-2xl rounded-none text-center flex flex-col items-center gap-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="relative">
              <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-primary animate-ping" />
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-3xl">
                🚀
              </div>
            </div>
            
            <div className="space-y-2">
              <h2 className="text-xl font-black uppercase tracking-tight text-foreground">
                Nueva versión disponible
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Hemos publicado cambios importantes y mejoras en la aplicación para asegurar que tu experiencia sea óptima. Por favor, actualiza para continuar.
              </p>
            </div>

            <div className="w-full pt-2">
              <Button
                onClick={() => window.location.reload()}
                className="w-full h-11 bg-primary hover:bg-primary/95 text-primary-foreground font-black text-xs uppercase tracking-widest rounded-none shadow-md transition-all flex items-center justify-center gap-2"
              >
                Actualizar ahora
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Header */}
      <header ref={headerRef} className="px-4 lg:px-16 py-3 sm:py-6 border-b border-border flex flex-row justify-between items-center gap-4 bg-gradient-to-br from-purple/10 via-background to-primary/10 sticky top-0 z-50 backdrop-blur-md">
        <div className="flex items-center gap-4 flex-wrap sm:flex-nowrap">
          <div className="flex flex-col">
            <h1 className="text-[20px] sm:text-[32px] lg:text-[42px] font-black leading-none tracking-tight uppercase">
              <span className="text-purple">Qui</span>
              <span className="text-primary drop-shadow-[0_0_15px_rgba(237,28,36,0.3)]">Mela</span>
            </h1>
          </div>
          {!isApprovedAdmin && (guestLeagueId || selectedLeagueId) && (
            <div id="banner-container-header" className="shrink-0">
              <a 
                href={HEADER_BANNERS[currentBannerIndex].link} 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:opacity-90 transition-opacity block"
              >
                <img 
                  key={currentBannerIndex}
                  src={HEADER_BANNERS[currentBannerIndex].img} 
                  alt={HEADER_BANNERS[currentBannerIndex].alt} 
                  className="w-[219px] h-[50px] object-contain animate-fade-in"
                  referrerPolicy="no-referrer"
                />
              </a>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              {/* 1. Mis Quinielas (Home icon only, matching height and design) */}
              {(selectedLeagueId || (showSuperAdminPanel && isSuperAdmin)) && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleProtectedAction(() => {
                    setSelectedLeagueId(null);
                    setShowSuperAdminPanel(false);
                  })}
                  className="h-8 sm:h-9 w-8 sm:w-9 p-0 rounded-none border-primary/40 text-primary hover:bg-primary/5 flex items-center justify-center shrink-0 transition-all"
                  title="Mis Quinielas"
                >
                  <Home className="w-4 h-4" />
                </Button>
              )}

              {/* 2. Súper Admin Panel */}
              {isSuperAdmin && (
                <Button 
                  variant={showSuperAdminPanel ? "default" : "outline"} 
                  size="sm" 
                  onClick={() => handleProtectedAction(() => {
                    setShowSuperAdminPanel(!showSuperAdminPanel);
                    setSelectedLeagueId(null);
                  })}
                  className={cn(
                    "text-[9px] font-black uppercase tracking-widest gap-1.5 sm:gap-2 h-8 sm:h-9 w-8 sm:w-auto p-0 sm:px-4 rounded-none relative overflow-visible shrink-0 transition-all flex items-center justify-center",
                    showSuperAdminPanel ? "bg-primary text-primary-foreground" : "border-primary/40 text-primary hover:bg-primary/5"
                  )}
                  title="Panel Súper Admin"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" /> 
                  <span className="hidden sm:inline">Súper Admin</span>
                  {adminRequests.filter(r => r.status === 'pending').length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5 z-10">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-450 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                    </span>
                  )}
                </Button>
              )}

              {/* 3. Simula */}
              {isSuperAdmin && !showSuperAdminPanel && (
                <Button
                  variant={isSimulationMode ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setClickCount(prev => prev + 1);
                    if (clickCount + 1 >= 5) {
                      setIsSimulationMode(!isSimulationMode);
                      setClickCount(0);
                      toast.info(isSimulationMode ? 'Modo 2026 Activado' : 'Modo Simulación 2022 Activado');
                    }
                  }}
                  className={cn(
                    "text-[9px] font-black uppercase tracking-widest gap-1.5 sm:gap-2 h-8 sm:h-9 w-8 sm:w-auto p-0 sm:px-4 rounded-none shrink-0 transition-all flex items-center justify-center",
                    isSimulationMode 
                      ? "bg-lime text-black border-lime hover:bg-lime/90 font-black" 
                      : "border-lime/40 text-lime hover:bg-lime/5 font-black"
                  )}
                  title="Simulación"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Simula</span>
                </Button>
              )}

              {/* User Profiling Area */}
              <div className="flex flex-col items-end shrink-0 ml-1">
                <span className="text-[11px] sm:text-[12px] font-black uppercase tracking-widest max-w-[140px] sm:max-w-none truncate">{user.displayName}</span>
                <button type="button" onClick={() => handleProtectedAction(handleLogout)} className="text-[10px] text-muted-foreground hover:text-primary uppercase font-bold tracking-widest transition-colors">Salir</button>
              </div>
              {user.photoURL && <img src={user.photoURL} alt="Profile" className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-primary/30 shrink-0" referrerPolicy="no-referrer" />}
            </div>
          ) : (
            !guestLeagueId && !selectedLeagueId && (
              <Button size="sm" onClick={handleLogin} className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 uppercase text-[9px] sm:text-[10px] font-black tracking-widest px-3 sm:px-6 h-8 sm:h-10 rounded-none">
                Soy Admin
              </Button>
            )
          )}
        </div>
      </header>

      <main className="px-6 lg:px-16 pb-16">
        <Toaster position="top-center" />
        
        {isSimulationMode && (
          <div className="mb-12 p-6 pt-[5px] bg-purple/10 border border-purple/30 rounded-lg space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-purple font-black uppercase text-xs tracking-widest">
                <FlaskConical className="h-4 w-4" />
                Panel de Simulación
              </div>
              {activeLeague?.competition === 'CL' && (
                <div className="text-[10px] bg-sky-500/10 text-sky-500 px-3 py-1 font-black uppercase tracking-tight border border-sky-500/20">
                  Modo Tiempo Real (CL) Sugerido
                </div>
              )}
              <Button size="sm" variant="outline" onClick={seedTestUsers} className="text-[9px] font-black uppercase tracking-widest h-8">
                Generar Usuarios de Prueba
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Fecha y Hora Simulada (Format 24h - United 2026)</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="date" 
                      min="2026-06-11" 
                      max="2026-07-24"
                      value={simulatedDate.split('T')[0] || '2026-06-11'}
                      onChange={(e) => {
                        const datePart = e.target.value;
                        const timePart = simulatedDate.split('T')[1] || '12:00:00Z';
                        setSimulatedDate(`${datePart}T${timePart}`);
                      }}
                      className="flex-1 bg-background border border-border px-3 py-2 text-xs font-mono h-9 rounded-none text-foreground"
                    />
                    <div className="flex items-center gap-1.5 bg-background border border-border px-3 py-1 text-xs font-mono h-9">
                      <select
                        value={simulatedDate.split('T')[1]?.substring(0, 2) || '12'}
                        onChange={(e) => {
                          const datePart = simulatedDate.split('T')[0] || '2026-06-11';
                          const minPart = simulatedDate.split('T')[1]?.substring(3, 5) || '00';
                          setSimulatedDate(`${datePart}T${e.target.value}:${minPart}:00Z`);
                        }}
                        className="bg-transparent border-none outline-none cursor-pointer font-bold text-center w-8 text-foreground"
                      >
                        {Array.from({ length: 24 }).map((_, h) => {
                          const val = String(h).padStart(2, '0');
                          return <option key={val} value={val} className="bg-zinc-950 text-white">{val}</option>;
                        })}
                      </select>
                      <span className="text-muted-foreground font-black">:</span>
                      <select
                        value={simulatedDate.split('T')[1]?.substring(3, 5) || '00'}
                        onChange={(e) => {
                          const datePart = simulatedDate.split('T')[0] || '2026-06-11';
                          const hourPart = simulatedDate.split('T')[1]?.substring(0, 2) || '12';
                          setSimulatedDate(`${datePart}T${hourPart}:${e.target.value}:00Z`);
                        }}
                        className="bg-transparent border-none outline-none cursor-pointer font-bold text-center w-8 text-foreground"
                      >
                        {Array.from({ length: 60 }).map((_, m) => {
                          const val = String(m).padStart(2, '0');
                          return <option key={val} value={val} className="bg-zinc-950 text-white">{val}</option>;
                        })}
                      </select>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold ml-1">HRS</span>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Simular por Fase</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { day: 1, label: "Grupos J1", date: '2026-06-11T12:00:00Z' },
                      { day: 2, label: "Grupos J2", date: '2026-06-18T12:00:00Z' },
                      { day: 3, label: "Grupos J3", date: '2026-06-24T12:00:00Z' },
                      { day: 4, label: "Dieciseisavos", date: '2026-06-28T12:00:00Z' },
                      { day: 5, label: "Octavos", date: '2026-07-04T12:00:00Z' },
                      { day: 6, label: "Cuartos", date: '2026-07-09T12:00:00Z' },
                      { day: 7, label: "Semifinales", date: '2026-07-14T12:00:00Z' },
                      { day: 8, label: "Gran Final", date: '2026-07-18T12:00:00Z' }
                    ].map(phase => (
                      <Button
                        key={phase.day}
                        size="sm"
                        variant={currentMatchday === phase.day ? "default" : "outline"}
                        onClick={() => {
                          setSimulatedDate(phase.date);
                        }}
                        className="text-[10px] font-bold h-8 uppercase tracking-wider rounded-none"
                      >
                        {phase.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex items-center">
                <p className="text-[10px] text-muted-foreground leading-relaxed uppercase tracking-wider bg-black/20 p-4 border-l-2 border-purple">
                  Mueva la fecha hacia atrás or adelante para simular el avance del Mundial 2026. Los partidos anteriores a la fecha elegida aparecerán con resultados (simulados) y se calcularán tus puntos.
                </p>
              </div>
            </div>
          </div>
        )}

        {!user && !guestLeagueId ? (
           <div className="py-20 text-center space-y-12 max-w-lg mx-auto">
              {recentLeagues.length > 0 ? (
                // Layout with Recent Leagues First
                <div className="space-y-8">
                  <div className="inline-flex p-3.5 bg-primary/10 border border-primary/30 rounded-full mb-1 animate-pulse">
                    <Trophy className="w-10 h-10 text-primary" />
                  </div>
                  
                  <div className="space-y-3">
                    <h2 className="text-2xl font-black uppercase tracking-tight text-center text-primary">Mis Quinielas</h2>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground text-center mb-6">
                      Selecciona una de tus quinielas recientes para ingresar
                    </p>
                    
                    <div className="flex flex-col gap-2.5 max-w-sm mx-auto text-left">
                      {recentLeagues.map((league) => (
                        <div key={league.id} className="flex items-center justify-between bg-zinc-950/40 border-2 border-zinc-700 hover:border-sky-500 p-2.5 pl-4 transition-all group animate-fade-in shadow-md">
                          <button
                            onClick={() => {
                              setGuestLeagueId(league.id);
                              localStorage.setItem('guest_league_id', league.id);
                              toast.success(`Cargando quiniela: ${league.name}`);
                            }}
                            className="flex-1 text-left flex items-baseline justify-between pr-3 cursor-pointer min-w-0"
                          >
                            <span className="text-[15px] sm:text-[16px] font-black text-foreground group-hover:text-sky-450 transition-colors uppercase truncate mr-2">
                              {league.name}
                            </span>
                            <span className="text-[15px] sm:text-[16px] text-sky-400 group-hover:text-sky-350 font-mono shrink-0 font-bold tracking-wider">
                              {league.id}
                            </span>
                          </button>
                          
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-red-400 hover:bg-white/5 rounded-none cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromRecentLeagues(league.id);
                            }}
                            title="Eliminar de recientes"
                          >
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Smaller, less important visual code entry section */}
                  <div className="pt-8 border-t border-border/40 mt-8 space-y-4">
                    <h3 className="text-[11px] font-black uppercase tracking-[0.15em] text-muted-foreground text-center">
                      ¿Quieres ingresar a otra quiniela?
                    </h3>
                    
                    <div className="flex gap-2 max-w-sm mx-auto mt-2">
                      <Input
                        type="text"
                        placeholder="INGRESA CÓDIGO"
                        value={guestInputCode}
                        onChange={(e) => setGuestInputCode(e.target.value.toUpperCase().replace(/\s/g, ''))}
                        className="h-11 text-center text-[16px] md:text-xs font-black tracking-widest uppercase rounded-none border-border bg-black/10"
                      />
                      <Button onClick={handleJoinAsGuest} className="h-11 text-[11px] font-black uppercase tracking-widest px-6 bg-sky-600 hover:bg-sky-700 text-white shadow-md">
                        Ingresar
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                // Original Layout (No Recent Leagues Map)
                <div className="space-y-8">
                  <div className="inline-flex p-4 bg-primary/10 border border-primary/30 rounded-full mb-4 animate-bounce">
                    <Trophy className="w-12 h-12 text-primary" />
                  </div>
                  <div className="space-y-4">
                    <h2 className="text-3xl font-black uppercase tracking-tight">Ingresa el Código de tu Quiniela</h2>
                    <p className="text-muted-foreground uppercase text-[11px] font-bold tracking-widest leading-relaxed">
                      Coloca el código provisto por tu Administrador para ingresar a ver tu ranking, clasificaciones, resultados en vivo y predicciones.
                    </p>
                    
                    <div className="flex gap-2 mt-8">
                      <Input
                        type="text"
                        placeholder="INGRESA CÓDIGO"
                        value={guestInputCode}
                        onChange={(e) => setGuestInputCode(e.target.value.toUpperCase().replace(/\s/g, ''))}
                        className="h-12 text-center text-[16px] md:text-sm font-black tracking-widest uppercase rounded-none border-border"
                      />
                      <Button onClick={handleJoinAsGuest} className="h-12 text-xs font-black uppercase tracking-widest px-8">
                        Ingresar
                      </Button>
                    </div>
                  </div>
                </div>
              )}
                
              <div className="pt-8 border-t border-border mt-12 flex flex-col items-center gap-4">
                <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">
                  ¿Eres el organizador o administrador de la liga?
                </p>
                <Button onClick={handleLogin} variant="outline" size="sm" className="text-[9px] font-black uppercase tracking-widest h-9 border-primary/30 text-primary hover:bg-primary/10">
                  Iniciar Sesión como Administrador
                </Button>
              </div>
           </div>
        ) : !activeLeagueId ? (
          showSuperAdminPanel && isSuperAdmin ? (
            <div className="space-y-12 max-w-5xl mx-auto py-8">
              {/* Header de Panel Súper Admin */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-border mb-0">
                <div className="space-y-2">
                  <h2 className="text-[24px] font-black uppercase tracking-tight text-primary flex items-center gap-3">
                    <LayoutDashboard className="w-6 h-6 text-primary" /> Panel Súper Admin
                  </h2>
                </div>
              </div>

              {/* Sub-navegación del Panel Súper Admin */}
              <div className="flex flex-nowrap overflow-x-auto md:grid md:grid-cols-6 border-b border-border w-full !mt-0 gap-0 scrollbar-none">
                <button
                  type="button"
                  onClick={() => {
                    setSuperAdminTab('admins');
                    setEditingAdminId(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-0 sm:gap-2 px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-wider border-b-2 transition-all rounded-none shrink-0 md:shrink w-auto md:w-full",
                    superAdminTab === 'admins' 
                      ? "border-primary text-primary bg-primary/5 font-black" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Users className="w-5 h-5 text-primary" />
                  <span className="hidden sm:inline">Administradores</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSuperAdminTab('requests')}
                  className={cn(
                    "flex items-center justify-center gap-0 sm:gap-2 px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-wider border-b-2 transition-all rounded-none relative shrink-0 md:shrink w-auto md:w-full",
                    superAdminTab === 'requests' 
                      ? "border-primary text-primary bg-primary/5 font-black" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <UserPlus className="w-5 h-5 text-primary" />
                  <span className="hidden sm:inline">Solicitudes</span>
                  {adminRequests.filter(r => r.status === 'pending').length > 0 && (
                    <span className="ml-1 bg-red-500 text-white font-mono text-[9px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                      {adminRequests.filter(r => r.status === 'pending').length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuperAdminTab('leagues');
                    setEditingAdminId(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-0 sm:gap-2 px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-wider border-b-2 transition-all rounded-none shrink-0 md:shrink w-auto md:w-full",
                    superAdminTab === 'leagues' 
                      ? "border-primary text-primary bg-primary/5 font-black" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Trophy className="w-5 h-5 text-primary" />
                  <span className="hidden sm:inline">Quinielas ({allLeagues.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuperAdminTab('puntos_extras');
                    setEditingAdminId(null);
                    if (!adminSelectedLeagueId && allLeagues.length > 0) {
                      setAdminSelectedLeagueId(allLeagues[0].id);
                    }
                  }}
                  className={cn(
                    "flex items-center justify-center gap-0 sm:gap-2 px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-wider border-b-2 transition-all rounded-none shrink-0 md:shrink w-auto md:w-full",
                    superAdminTab === 'puntos_extras' 
                      ? "border-primary text-primary bg-primary/5 font-black" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Award className="w-5 h-5 text-primary" />
                  <span className="hidden sm:inline">Puntos Extras</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuperAdminTab('api_query');
                    setEditingAdminId(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-0 sm:gap-2 px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-wider border-b-2 transition-all rounded-none shrink-0 md:shrink w-auto md:w-full",
                    superAdminTab === 'api_query' 
                      ? "border-primary text-primary bg-primary/5 font-black" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Database className="w-5 h-5 text-primary" />
                  <span className="hidden sm:inline font-black">Consola API</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuperAdminTab('backups');
                    setEditingAdminId(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-0 sm:gap-2 px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-wider border-b-2 transition-all rounded-none shrink-0 md:shrink w-auto md:w-full",
                    superAdminTab === 'backups' 
                      ? "border-primary text-primary bg-primary/5 font-black" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <History className="w-5 h-5 text-primary" />
                  <span className="hidden sm:inline font-black">Backups</span>
                </button>
              </div>

              {superAdminTab === 'admins' ? (
                <div className={cn("grid grid-cols-1 gap-10", editingAdminId ? "lg:grid-cols-[350px_1fr]" : "lg:grid-cols-1")}>
                  {/* Coumna de Formulario si se está editando */}
                  {editingAdminId && (
                    <Card className="bg-card border-2 border-border rounded-none h-fit">
                      <CardHeader className="border-b border-border bg-primary/5">
                        <CardTitle className="text-sm font-black uppercase tracking-wider text-foreground">
                          Editar Administrador
                        </CardTitle>
                        <CardDescription className="text-[10px] uppercase font-bold text-muted-foreground">
                          Modifica los límites de creación de este administrador
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="p-6 space-y-6">
                        <form onSubmit={handleSaveAdmin} className="space-y-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Correo Electrónico</label>
                            <Input 
                              type="email"
                              placeholder="ejemplo@correo.com"
                              value={adminFormEmail}
                              onChange={(e) => setAdminFormEmail(e.target.value)}
                              disabled={true}
                              required
                              className="bg-background border-border text-[16px] md:text-xs rounded-none h-10 uppercase font-bold opacity-65"
                            />
                          </div>
                          
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Rol de Acceso</label>
                            <select 
                              value={adminFormRole}
                              onChange={(e) => setAdminFormRole(e.target.value as any)}
                              disabled={isSavingAdmin || adminFormEmail.toLowerCase() === 'melaniagonzalez@gmail.com'}
                              className="w-full bg-background border border-border h-10 px-3 text-[16px] md:text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-none rounded-none uppercase font-bold"
                            >
                              <option value="admin">Administrador Regular (Admin)</option>
                              {isSuperAdmin && (
                                <option value="superadmin">Súper Administrador (Super Admin)</option>
                              )}
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Permiso de Creación (Máx. Quinielas)</label>
                            <Input 
                              type="number"
                              min={1}
                              max={100}
                              value={adminFormMaxLeagues}
                              onChange={(e) => setAdminFormMaxLeagues(Number(e.target.value))}
                              disabled={isSavingAdmin}
                              required
                              className="bg-background border-border text-[16px] md:text-xs rounded-none h-10 font-bold"
                            />
                          </div>

                          <div className="flex gap-2 pt-2">
                            <Button 
                              type="submit" 
                              disabled={isSavingAdmin}
                              className="flex-1 uppercase text-[10px] font-black tracking-wider h-11 rounded-none shadow-md"
                            >
                              {isSavingAdmin ? 'Guardando...' : 'Actualizar'}
                            </Button>
                            <Button 
                              type="button" 
                              variant="outline"
                              onClick={() => {
                                setEditingAdminId(null);
                                setAdminFormEmail('');
                                setAdminFormRole('admin');
                                setAdminFormMaxLeagues(1);
                              }}
                              className="uppercase text-[10px] font-black tracking-wider border-border h-11 rounded-none"
                            >
                              Cancelar
                            </Button>
                          </div>
                        </form>
                      </CardContent>
                    </Card>
                  )}

                  {/* Columna de Tabla */}
                  <div className="space-y-4">
                    <div className="bg-card border-2 border-border overflow-hidden rounded-none">
                      <Table>
                        <TableHeader className="bg-primary/5 border-b border-border">
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="text-[10px] font-black uppercase text-muted-foreground tracking-wider py-4">Correo Electrónico</TableHead>
                            <TableHead className="text-[10px] font-black uppercase text-muted-foreground tracking-wider py-4">Permisos</TableHead>
                            <TableHead className="text-[10px] font-black uppercase text-muted-foreground tracking-wider py-4 text-center">Quinielas creadas</TableHead>
                            <TableHead className="text-[10px] font-black uppercase text-muted-foreground tracking-wider py-4 text-center">Límite Permitido</TableHead>
                            <TableHead className="text-[10px] font-black uppercase text-muted-foreground tracking-wider py-4 text-right">Acciones</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {dbAdmins.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center text-muted-foreground py-16 text-xs uppercase font-black tracking-widest">
                                Cargando administradores...
                              </TableCell>
                            </TableRow>
                          ) : (
                            dbAdmins.map((adm) => {
                              const leaguesCount = getLeaguesCreatedCount(adm.email);
                              const percent = Math.min(100, Math.round((leaguesCount / (adm.maxLeaguesAllowed || 1)) * 100));
                              const isSelf = user && adm.email.toLowerCase() === user.email?.toLowerCase();
                              
                              return (
                                <TableRow key={adm.id || adm.email} className="border-b border-border hover:bg-white/5 transition-colors">
                                  <TableCell className="py-4 font-black text-xs text-foreground max-w-[150px] sm:max-w-none truncate uppercase">
                                    {adm.email} {isSelf && <span className="text-primary text-[8px] ml-1 bg-primary/10 border border-primary/20 px-1 py-0.5 rounded">TÚ</span>}
                                  </TableCell>
                                  <TableCell className="py-4">
                                    {adm.role === 'superadmin' ? (
                                      isSuperAdmin ? (
                                        <span className="bg-primary/10 border border-primary/20 text-primary text-[8px] font-black uppercase px-2 py-0.5 tracking-tight rounded-none select-none">
                                          Súper Admin
                                        </span>
                                      ) : null
                                    ) : (
                                      <span className="bg-sky-500/10 border border-sky-500/20 text-sky-450 text-[8px] font-black uppercase px-2 py-0.5 tracking-tight rounded-none select-none">
                                        Liga Admin
                                      </span>
                                    )}
                                  </TableCell>
                                  <TableCell className="py-4 text-center">
                                    <div className="flex flex-col items-center justify-center gap-1">
                                      <span className="text-xs font-black text-foreground">
                                        {leaguesCount}
                                      </span>
                                      <span className="text-[9px] text-muted-foreground font-mono uppercase font-bold">
                                        {percent}% ocupado
                                      </span>
                                    </div>
                                  </TableCell>
                                  <TableCell className="py-4 text-center font-black text-xs text-muted-foreground">
                                    {adm.maxLeaguesAllowed} 
                                  </TableCell>
                                  <TableCell className="py-4 text-right">
                                    <div className="flex justify-end gap-1.5">
                                      <Button 
                                        size="sm" 
                                        variant="outline" 
                                        onClick={() => handleEditAdminClick(adm)}
                                        className="h-8 w-8 p-0 border-border hover:bg-white/5 rounded-none"
                                        title="Editar Administrador"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </Button>
                                      {!isSelf && (
                                        <Button 
                                          size="sm" 
                                          variant="outline" 
                                          onClick={() => handleDeleteAdminClick(adm.id, adm.email)}
                                          className="h-8 w-8 p-0 border-border text-red hover:bg-red/10 hover:text-red hover:border-red rounded-none"
                                          title="Eliminar Administrador"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>
              ) : superAdminTab === 'requests' ? (
                <div className="space-y-6">
                  {/* Filtro sub-navegación por estatus */}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant={requestStatusFilter === 'pending' ? 'default' : 'outline'}
                      onClick={() => setRequestStatusFilter('pending')}
                      className="text-[10px] uppercase font-black tracking-wider rounded-none h-10 border-border"
                    >
                      Pendientes
                      <span className={cn(
                        "ml-2 px-1.5 py-0.5 text-[9px] font-mono font-black rounded-full",
                        requestStatusFilter === 'pending' ? "bg-primary-foreground text-primary" : "bg-primary/10 text-primary"
                      )}>
                        {adminRequests.filter(r => (r.status || 'pending') === 'pending').length}
                      </span>
                    </Button>
                    <Button
                      variant={requestStatusFilter === 'approved' ? 'default' : 'outline'}
                      onClick={() => setRequestStatusFilter('approved')}
                      className="text-[10px] uppercase font-black tracking-wider rounded-none h-10 border-border"
                    >
                      Aprobadas
                      <span className={cn(
                        "ml-2 px-1.5 py-0.5 text-[9px] font-mono font-black rounded-full",
                        requestStatusFilter === 'approved' ? "bg-primary-foreground text-primary" : "bg-primary/10 text-primary"
                      )}>
                        {adminRequests.filter(r => r.status === 'approved').length}
                      </span>
                    </Button>
                    <Button
                      variant={requestStatusFilter === 'rejected' ? 'default' : 'outline'}
                      onClick={() => setRequestStatusFilter('rejected')}
                      className="text-[10px] uppercase font-black tracking-wider rounded-none h-10 border-border"
                    >
                      Denegadas
                      <span className={cn(
                        "ml-2 px-1.5 py-0.5 text-[9px] font-mono font-black rounded-full",
                        requestStatusFilter === 'rejected' ? "bg-primary-foreground text-primary" : "bg-primary/10 text-primary"
                      )}>
                        {adminRequests.filter(r => r.status === 'rejected').length}
                      </span>
                    </Button>
                  </div>

                  {/* Listado de Solicitudes según Estatus */}
                  <Card className="bg-card border-2 border-border rounded-none shadow-sm">
                    <CardHeader className="border-b border-border bg-primary/5">
                      <CardTitle className="text-sm font-black uppercase tracking-wider text-foreground">
                        {requestStatusFilter === 'pending' && "Peticiones de Acceso Pendientes"}
                        {requestStatusFilter === 'approved' && "Solicitudes de Acceso Aprobadas"}
                        {requestStatusFilter === 'rejected' && "Accesos Cancelados o Denegados"}
                      </CardTitle>
                      <CardDescription className="text-[10px] uppercase font-bold text-muted-foreground">
                        {requestStatusFilter === 'pending' && "Usuarios que solicitaron permisos de administrador para crear quinielas"}
                        {requestStatusFilter === 'approved' && "Usuarios aprobados que tienen rol activo de administración"}
                        {requestStatusFilter === 'rejected' && "Usuarios cuyas solicitudes fueron rechazadas o desactivadas"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                      {adminRequests.filter(r => (r.status || 'pending') === requestStatusFilter).length === 0 ? (
                        <div className="text-center py-16 space-y-3">
                          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 border border-primary/20 text-primary">
                            <Info className="w-5 h-5 animate-pulse" />
                          </div>
                          <p className="text-[10px] uppercase font-black tracking-wider text-muted-foreground">
                            No hay solicitudes {requestStatusFilter === 'pending' ? 'pendientes' : requestStatusFilter === 'approved' ? 'aprobadas' : 'denegadas'}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4 divide-y divide-border">
                          {adminRequests.filter(r => (r.status || 'pending') === requestStatusFilter).map((req, idx) => (
                            <div key={req.id || idx} className={`${idx > 0 ? 'pt-4' : ''} flex flex-col md:flex-row md:items-center justify-between gap-4`}>
                              <div className="flex items-start gap-3">
                                {req.photoURL ? (
                                  <img 
                                    src={req.photoURL} 
                                    alt="Request Profile" 
                                    className="w-10 h-10 rounded-full border border-border shrink-0 mt-0.5" 
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-xs font-black tracking-wider uppercase text-primary mt-0.5">
                                    {req.displayName?.substring(0,2) || 'AN'}
                                  </div>
                                )}
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <p className="text-[12px] font-black uppercase tracking-tight text-foreground truncate">{req.displayName || 'Anónimo'}</p>
                                    {req.createdAt && (
                                      <span className="text-[9px] text-muted-foreground font-mono">
                                        ({new Date(req.createdAt).toLocaleDateString()})
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[10px] font-mono text-muted-foreground truncate">{req.email}</p>
                                  
                                  <div className="flex items-center gap-1.5 pt-0.5">
                                    <span className="text-[9px] uppercase font-bold text-muted-foreground/80">Estatus:</span>
                                    {req.status === 'approved' ? (
                                      <span className="text-[8px] font-black uppercase px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-450 rounded-sm">Aceptada</span>
                                    ) : req.status === 'rejected' ? (
                                      <span className="text-[8px] font-black uppercase px-2 py-0.5 bg-red-500/10 border border-red-500/20 text-red-500 rounded-sm">Denegada</span>
                                    ) : (
                                      <span className="text-[8px] font-black uppercase px-2 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-sm">Pendiente</span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Cambiar Estado */}
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                                <span className="text-[9px] font-black uppercase tracking-wider text-muted-foreground/80 hidden lg:inline">Cambiar estado a:</span>
                                <div className="grid grid-cols-3 sm:flex gap-1.5">
                                  <Button
                                    size="sm"
                                    onClick={() => handleUpdateUserRequestStatus(req, 'pending')}
                                    disabled={req.status === 'pending' || (req.status || 'pending') === 'pending'}
                                    variant="outline"
                                    className={cn(
                                      "h-8 text-[9px] font-black uppercase tracking-wider rounded-none border-border",
                                      (req.status === 'pending' || (req.status || 'pending') === 'pending') ? "opacity-35" : "hover:bg-amber-500/5 hover:text-amber-500 hover:border-amber-500/30"
                                    )}
                                  >
                                    Pendiente
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => handleUpdateUserRequestStatus(req, 'approved')}
                                    disabled={req.status === 'approved'}
                                    className={cn(
                                      "h-8 text-[9px] font-black uppercase tracking-wider rounded-none",
                                      req.status === 'approved' ? "opacity-35" : "bg-emerald-600 text-white hover:bg-emerald-700"
                                    )}
                                  >
                                    Aprobar
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => handleUpdateUserRequestStatus(req, 'rejected')}
                                    disabled={req.status === 'rejected'}
                                    variant="outline"
                                    className={cn(
                                      "h-8 text-[9px] font-black uppercase tracking-wider rounded-none border-border",
                                      req.status === 'rejected' ? "opacity-35" : "text-red-500 hover:bg-red-500/5 hover:border-red-500/30"
                                    )}
                                  >
                                    Denegar
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              ) : superAdminTab === 'leagues' ? (
                <div className="space-y-6">
                  <Card className="bg-card border-2 border-border rounded-none shadow-xl">
                    <CardHeader className="border-b border-border bg-primary/5">
                      <CardTitle className="text-sm font-black uppercase tracking-wider text-foreground">
                        Todas las Quinielas Registradas ({allLeagues.length})
                      </CardTitle>
                      <CardDescription className="text-[10px] uppercase font-bold text-muted-foreground">
                        Supervisa todas las quinielas que existen en el sistema, sus participantes y sus creadores
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                      {allLeagues.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground uppercase font-black tracking-wider text-xs">
                          No hay ninguna quiniela creada en la base de datos
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader className="border-b-2 border-border">
                              <TableRow className="border-none hover:bg-transparent">
                                <TableHead className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-3">Quiniela ID</TableHead>
                                <TableHead className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-3">Nombre</TableHead>
                                <TableHead className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-3">Competencia</TableHead>
                                <TableHead className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-3">Cierre</TableHead>
                                <TableHead className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-3">Creador (Dueño)</TableHead>
                                <TableHead className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-3 text-center">Participantes</TableHead>
                                <TableHead className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-3">Fecha Creación</TableHead>
                                <TableHead className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-3 text-right">Acciones</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody className="divide-y divide-border">
                              {allLeagues.map((league) => {
                                const creator = allRegisteredUsers.find(u => u.uid === league.creatorId);
                                const isCL = league.competition === 'CL';
                                return (
                                  <TableRow key={league.id} className="border-none hover:bg-white/5 transition-colors">
                                    <TableCell className="py-4 font-mono text-xs font-bold text-primary">
                                      <div className="flex items-center gap-2">
                                        <span className="bg-primary/10 px-2 py-1 select-all hover:bg-primary/20 transition-colors uppercase border border-primary/20">
                                          {league.id}
                                        </span>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-6 w-6 p-0 hover:bg-white/10 text-muted-foreground hover:text-primary rounded-none"
                                          onClick={() => {
                                            navigator.clipboard.writeText(league.id);
                                            toast.success('Código copiado al portapapeles');
                                          }}
                                          title="Copiar Código"
                                        >
                                          <FileText className="w-3 h-3" />
                                        </Button>
                                      </div>
                                    </TableCell>
                                    <TableCell className="py-4 font-bold text-xs text-foreground uppercase">
                                      {league.name}
                                    </TableCell>
                                    <TableCell className="py-4">
                                      <span className={cn(
                                        "text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-none border",
                                        isCL 
                                          ? "bg-blue-500/10 border-blue-500/20 text-blue-400" 
                                          : "bg-amber-500/10 border-amber-500/20 text-amber-400"
                                      )}>
                                        {isCL ? 'Champions League' : 'Mundial 2026'}
                                      </span>
                                    </TableCell>
                                    <TableCell className="py-4">
                                      <div className="flex items-center gap-1.5">
                                        <span className={cn(
                                          "text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-none border border-dashed select-none shrink-0",
                                          league.configType === 'C'
                                             ? "bg-sky-500/10 border-sky-500/30 text-sky-400"
                                             : league.configType === 'B' 
                                            ? "bg-purple-500/10 border-purple-500/30 text-purple-400" 
                                            : "bg-zinc-500/10 border-zinc-500/30 text-zinc-400"
                                        )}>
                                          Opción {league.configType || 'A'}
                                        </span>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-6 w-6 p-0 hover:bg-white/10 text-muted-foreground hover:text-primary rounded-none"
                                          onClick={() => {
                                            setConfigModalLeague(league);
                                            setTempConfigType(league.configType || 'A');
                                            setIsConfigModalOpen(true);
                                          }}
                                          title="Editar Configuración de Cierre"
                                        >
                                          <Settings className="w-3 w-3" />
                                        </Button>
                                      </div>
                                    </TableCell>
                                    <TableCell className="py-4 text-xs font-bold text-foreground">
                                      {creator ? (
                                        <div className="flex flex-col">
                                          <span className="uppercase text-foreground">{creator.displayName}</span>
                                          <span className="text-[9px] text-muted-foreground font-mono font-bold lowercase">{creator.email}</span>
                                        </div>
                                      ) : (
                                        <div className="flex flex-col">
                                          <span className="uppercase text-foreground">{league.creatorName || 'Usuario Desconocido'}</span>
                                          <span className="text-[9px] text-muted-foreground font-mono font-bold font-black uppercase">UID: {league.creatorId?.substring(0, 8)}...</span>
                                        </div>
                                      )}
                                    </TableCell>
                                    <TableCell className="py-4 text-center text-xs font-mono font-bold text-foreground">
                                      {(league.memberUids || []).filter((id: string) => id !== league.creatorId).length}
                                    </TableCell>
                                    <TableCell className="py-4 text-xs font-mono font-bold text-muted-foreground">
                                      {league.createdAt ? new Date(league.createdAt).toLocaleDateString('es-ES', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                      }) : 'N/A'}
                                    </TableCell>
                                    <TableCell className="py-4 text-right">
                                      <div className="flex justify-end gap-1.5">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-8 border-border text-foreground hover:bg-white/5 rounded-none text-[9px] font-black uppercase tracking-wider"
                                          onClick={() => {
                                            setSelectedLeagueId(league.id);
                                            setShowSuperAdminPanel(false);
                                            toast.success(`Explorando quiniela "${league.name}"`);
                                          }}
                                        >
                                          <Eye className="w-3.5 h-3.5 mr-1" />
                                          Ver
                                        </Button>
                                        <Button 
                                          size="sm" 
                                          variant="outline" 
                                          onClick={() => {
                                            setLeagueToDeleteAdmin({ id: league.id, name: league.name });
                                            setIsDeleteLeagueConfirmOpen(true);
                                          }}
                                          className="h-8 w-8 p-0 border-border text-red hover:bg-red/10 hover:text-red hover:border-red rounded-none"
                                          title="Eliminar Quiniela"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              ) : superAdminTab === 'api_query' ? (
                <div className="space-y-6 animate-in fade-in duration-300">
                  <Card className="bg-card border-2 border-border rounded-none shadow-xl">
                    <CardHeader className="border-b border-border bg-primary/5">
                      <CardTitle className="text-sm font-black uppercase tracking-wider text-foreground flex items-center gap-2">
                        <Terminal className="w-5 h-5 text-primary" /> Consola de Consultas de Football-Data API
                      </CardTitle>
                      <CardDescription className="text-[10px] uppercase font-bold text-muted-foreground leading-relaxed">
                        Realiza de manera directa peticiones HTTP GET autenticadas a la API oficial de football-data.org usando tus llaves de superadministrador. Útil para verificar resultados reales de partidos y depurar anomalías de sincronización.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 space-y-6">
                      
                      {/* Presets rater-limit quick query list */}
                      <div className="space-y-3">
                        <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                          Consultas Rápidas (Ahorro de Tiempo)
                        </span>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-muted/30 p-4 border border-border">
                          <div>
                            <span className="text-[9px] font-mono font-black uppercase tracking-widest text-primary/80 block mb-1.5">
                              🌎 Copa del Mundo 2026 (WC)
                            </span>
                            <div className="flex flex-col gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions/WC/matches");
                                  handleApiConsoleSubmit("competitions/WC/matches");
                                }}
                              >
                                /matches (Partidos)
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions/WC/teams");
                                  handleApiConsoleSubmit("competitions/WC/teams");
                                }}
                              >
                                /teams (Equipos)
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions/WC/standings");
                                  handleApiConsoleSubmit("competitions/WC/standings");
                                }}
                              >
                                /standings (Tablas)
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions/WC/scorers");
                                  handleApiConsoleSubmit("competitions/WC/scorers");
                                }}
                              >
                                /scorers (Goleadores)
                              </Button>
                            </div>
                          </div>

                          <div>
                            <span className="text-[9px] font-mono font-black uppercase tracking-widest text-secondary block mb-1.5">
                              🏆 Champions League 24/25 (CL)
                            </span>
                            <div className="flex flex-col gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions/CL/matches");
                                  handleApiConsoleSubmit("competitions/CL/matches");
                                }}
                              >
                                /matches (Partidos)
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions/CL/teams");
                                  handleApiConsoleSubmit("competitions/CL/teams");
                                }}
                              >
                                /teams (Equipos)
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions/CL/standings");
                                  handleApiConsoleSubmit("competitions/CL/standings");
                                }}
                              >
                                /standings (Tablas)
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions/CL/scorers");
                                  handleApiConsoleSubmit("competitions/CL/scorers");
                                }}
                              >
                                /scorers (Goleadores)
                              </Button>
                            </div>
                          </div>

                          <div>
                            <span className="text-[9px] font-mono font-black uppercase tracking-widest text-muted-foreground block mb-1.5">
                              Otros de Interés
                            </span>
                            <div className="flex flex-col gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  setApiConsoleEndpoint("competitions");
                                  handleApiConsoleSubmit("competitions");
                                }}
                              >
                                /competitions (Torneos)
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[9px] font-bold transition-all h-7 py-1 px-3 border-border uppercase justify-start"
                                onClick={() => {
                                  const queryEx = "matches?dateFrom=2026-06-11&dateTo=2026-06-13";
                                  setApiConsoleEndpoint(queryEx);
                                  handleApiConsoleSubmit(queryEx);
                                }}
                              >
                                /matches (Junio 11-13)
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Custom Input Executor */}
                      <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                          Consulta Personalizada (Escribe la ruta que desees)
                        </label>
                        <div className="flex flex-col sm:flex-row gap-3">
                          <div className="flex-1 flex items-center bg-background border border-border h-11 px-3">
                            <span className="text-muted-foreground font-mono text-[10px] sm:text-xs select-none pr-1.5 border-r border-border mr-1.5 uppercase font-bold tracking-tight">https://api.football-data.org/v4/</span>
                            <input
                              type="text"
                              value={apiConsoleEndpoint}
                              onChange={(e) => setApiConsoleEndpoint(e.target.value)}
                              placeholder="competitions/WC/matches"
                              className="w-full bg-transparent border-0 p-0 text-[11px] sm:text-xs font-mono font-bold text-foreground focus:outline-none focus:ring-0"
                            />
                          </div>
                          <Button
                            onClick={() => handleApiConsoleSubmit()}
                            disabled={apiConsoleLoading}
                            className="h-11 px-6 text-[10px] font-black uppercase tracking-widest bg-primary hover:bg-primary/95 text-primary-foreground shadow-lg shadow-primary/20 flex items-center justify-center gap-2 rounded-none"
                          >
                            {apiConsoleLoading ? null : <Play className="w-3.5 h-3.5" />}
                            {apiConsoleLoading ? 'CONSULTANDO...' : 'CONSULTAR'}
                          </Button>
                        </div>
                      </div>

                      {/* Result Console Display */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                            Resultado de la Consulta (Salida del Servidor)
                          </span>
                          {apiConsoleResult && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-[9px] font-bold h-7 px-3 border-border uppercase font-mono flex items-center gap-1.5"
                              onClick={() => {
                                navigator.clipboard.writeText(JSON.stringify(apiConsoleResult, null, 2));
                                toast.success("¡JSON copiado al portapapeles!");
                              }}
                            >
                              <Copy className="w-3 h-3" /> Copiar JSON
                            </Button>
                          )}
                        </div>

                        {apiConsoleLoading && (
                          <div className="p-16 border border-dashed border-border flex flex-col justify-center items-center gap-3">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest animate-pulse">
                              Consultando API Externa... Por favor espera
                            </span>
                          </div>
                        )}

                        {apiConsoleError && (
                          <div className="bg-red-500/10 border-2 border-red-500/30 p-5 rounded-none font-mono text-xs text-red-100 space-y-2">
                            <h4 className="font-bold flex items-center gap-1 text-red"><AlertTriangle className="w-4 h-4 text-red" /> ERROR AL CONSULTAR:</h4>
                            <p className="font-bold leading-normal">{apiConsoleError}</p>
                            <p className="text-[10px] text-red-300 mt-2">
                              Asegúrate de que la ruta del endpoint sea correcta y que tu FOOTBALL_DATA_KEY no esté rate-limited o ausente.
                            </p>
                          </div>
                        )}

                        {!apiConsoleLoading && !apiConsoleError && !apiConsoleResult && (
                          <div className="p-12 border border-dashed border-border flex flex-col justify-center items-center text-center">
                            <Terminal className="w-8 h-8 text-muted-foreground mb-2" />
                            <h4 className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                              Consola Vacía
                            </h4>
                            <p className="text-[9px] text-muted-foreground uppercase font-bold max-w-[325px] mt-1 leading-normal">
                              Selecciona una consulta rápida de la sección de arriba o introduce una ruta personalizada y haz clic en Consultar para visualizar el payload real de la API.
                            </p>
                          </div>
                        )}

                        {apiConsoleResult && (
                          <div className="relative border border-border group overflow-hidden">
                            {/* Metadata segment */}
                            <div className="bg-muted/50 border-b border-border px-4 py-2 flex justify-between items-center text-[10px] font-mono font-bold uppercase text-muted-foreground select-none">
                              <span>HTTP 200 OK</span>
                              <span>Timestamp: {new Date().toLocaleTimeString()}</span>
                            </div>
                            
                            {/* Code console */}
                            <div className="max-h-[500px] overflow-auto bg-black p-4 font-mono text-[11px] leading-relaxed text-emerald-400">
                              <pre>{JSON.stringify(apiConsoleResult, null, 2)}</pre>
                            </div>
                          </div>
                        )}
                      </div>

                    </CardContent>
                  </Card>
                </div>
              ) : superAdminTab === 'backups' ? (
                <div className="space-y-6 animate-in fade-in duration-300">
                  <Card className="bg-card border-2 border-border rounded-none shadow-xl">
                    <CardHeader className="border-b border-border bg-primary/5">
                      <CardTitle className="text-sm font-black uppercase tracking-wider text-foreground flex items-center gap-2">
                        <History className="w-5 h-5 text-primary" /> Respaldos de Seguridad de la Base de Datos
                      </CardTitle>
                      <CardDescription className="text-[10px] uppercase font-bold text-muted-foreground leading-relaxed">
                        Crea y administra copias de seguridad completas de las quinielas, predicciones y perfiles de usuarios. Al llegar al límite de 20 respaldos, se borrará automáticamente el más viejo para dar espacio al nuevo.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 space-y-6">
                      
                      {/* Create Backup Input & Button */}
                      <div className="bg-muted/30 p-5 border border-border space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                          Crear Nuevo Respaldo Manual
                        </h4>
                        <div className="flex flex-col sm:flex-row gap-3">
                          <div className="flex-1">
                            <input
                              type="text"
                              value={backupLabel}
                              onChange={(e) => setBackupLabel(e.target.value)}
                              placeholder="Ej: Antes de la Fecha 3, Respaldo de Gaby reconstituido..."
                              className="w-full bg-background border border-border h-11 px-3 text-xs font-bold text-foreground focus:outline-none focus:border-primary placeholder:text-muted-foreground/50 rounded-none uppercase"
                            />
                            <span className="text-[9px] text-muted-foreground mt-1 block uppercase font-medium">
                              Deja en blanco para usar la fecha y hora actuales como título
                            </span>
                          </div>
                          <Button
                            onClick={handleCreateBackup}
                            disabled={isCreatingBackup || isRestoringBackupId !== null}
                            className="h-11 px-6 text-[10px] font-black uppercase tracking-widest bg-primary hover:bg-primary/95 text-primary-foreground shadow-lg shadow-primary/20 flex items-center justify-center gap-2 rounded-none shrink-0"
                          >
                            {isCreatingBackup ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                CREANDO RESPALDO...
                              </>
                            ) : (
                              <>
                                <Save className="w-3.5 h-3.5" />
                                CREAR BACKUP AHORA
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {/* Backup List Table */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                            Historial de Respaldos ({backups.length} de 20 guardados)
                          </span>
                        </div>

                        {backups.length === 0 ? (
                          <div className="p-12 border border-dashed border-border flex flex-col justify-center items-center text-center">
                            <History className="w-8 h-8 text-muted-foreground mb-2" />
                            <h4 className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                              Sin Respaldos Guardados
                            </h4>
                            <p className="text-[9px] text-muted-foreground uppercase font-bold max-w-[320px] mt-1 leading-normal">
                              Aún no has creado ninguna copia de seguridad de la base de datos. Utiliza el formulario de arriba para generar tu primer respaldo.
                            </p>
                          </div>
                        ) : (
                          <div className="border border-border overflow-x-auto">
                            <table className="w-full text-left border-collapse font-sans">
                              <thead>
                                <tr className="bg-muted border-b border-border text-[9px] font-black uppercase tracking-wider text-muted-foreground">
                                  <th className="p-3.5">Fecha y Hora</th>
                                  <th className="p-3.5">Descripción / Nota</th>
                                  <th className="p-3.5 text-center">Registros</th>
                                  <th className="p-3.5 text-right">Acciones</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {backups.map((backup) => {
                                  const stats = backup.snapshot || {};
                                  const usersCount = stats.users?.length || 0;
                                  const predsCount = stats.predictions?.length || 0;
                                  const leaguesCount = stats.leagues?.length || 0;

                                  const formattedDate = new Date(backup.createdAt).toLocaleString('es-ES', {
                                    year: 'numeric',
                                    month: '2-digit',
                                    day: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit'
                                  });

                                  const isRestoringThis = isRestoringBackupId === backup.id;

                                  return (
                                    <tr key={backup.id} className="hover:bg-muted/30 transition-colors text-xs font-bold text-foreground">
                                      <td className="p-3.5 font-mono text-[10px] text-muted-foreground select-all">
                                        {formattedDate}
                                      </td>
                                      <td className="p-3.5 text-foreground font-black uppercase tracking-tight select-all">
                                        {backup.label}
                                      </td>
                                      <td className="p-3.5 text-center font-mono text-[10px]">
                                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                          <span className="bg-primary/10 text-primary px-1.5 py-0.5 border border-primary/20 rounded-none uppercase select-none font-bold">
                                            👥 {usersCount} User{usersCount !== 1 ? 's' : ''}
                                          </span>
                                          <span className="bg-secondary/10 text-secondary px-1.5 py-0.5 border border-secondary/20 rounded-none uppercase select-none font-bold">
                                            ⚽ {predsCount} Pred{predsCount !== 1 ? 's' : ''}
                                          </span>
                                          <span className="bg-purple/10 text-purple px-1.5 py-0.5 border border-purple/20 rounded-none uppercase select-none font-bold">
                                            🏆 {leaguesCount} Quiniela{leaguesCount !== 1 ? 's' : ''}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="p-3.5 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                          {/* Restore action */}
                                          <Button
                                            onClick={() => handleRestoreBackup(backup)}
                                            disabled={isCreatingBackup || isRestoringBackupId !== null}
                                            variant="outline"
                                            size="sm"
                                            className="h-8 px-3 border-amber-500/30 text-amber-500 hover:bg-amber-500/10 hover:text-amber-500 text-[9px] font-black uppercase tracking-widest flex items-center gap-1"
                                          >
                                            {isRestoringThis ? (
                                              <>
                                                <Loader2 className="w-3 animate-spin text-amber-500" />
                                                RESTAURANDO...
                                              </>
                                            ) : (
                                              <>
                                                <CloudUpload className="w-3.5 h-3.5" />
                                                RESTAURAR
                                              </>
                                            )}
                                          </Button>

                                          {/* Download JSON action */}
                                          <Button
                                            onClick={() => {
                                              const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup, null, 2));
                                              const downloadAnchor = document.createElement('a');
                                              downloadAnchor.setAttribute("href", dataStr);
                                              downloadAnchor.setAttribute("download", `backup_${backup.label.replace(/\s+/g, '_')}_${backup.id}.json`);
                                              document.body.appendChild(downloadAnchor);
                                              downloadAnchor.click();
                                              downloadAnchor.remove();
                                              toast.success("¡Backup JSON descargado exitosamente!");
                                            }}
                                            disabled={isCreatingBackup || isRestoringBackupId !== null}
                                            variant="outline"
                                            size="sm"
                                            className="h-8 px-2 border-border text-muted-foreground hover:text-foreground text-[9px] font-black uppercase tracking-widest flex items-center gap-1"
                                            title="Descargar respaldo en formato JSON"
                                          >
                                            <Download className="w-3.5 h-3.5" />
                                            JSON
                                          </Button>

                                          {/* Download Excel action */}
                                          <Button
                                            onClick={() => handleDownloadExcelBackup(backup)}
                                            disabled={isCreatingBackup || isRestoringBackupId !== null}
                                            variant="outline"
                                            size="sm"
                                            className="h-8 px-2 border-green-600/30 text-green-500 hover:text-green-400 hover:bg-green-500/10 text-[9px] font-black uppercase tracking-widest flex items-center gap-1"
                                            title="Descargar respaldo en formato Excel (.xlsx)"
                                          >
                                            <FileSpreadsheet className="w-3.5 h-3.5 text-green-500" />
                                            EXCEL
                                          </Button>

                                          {/* Delete action */}
                                          <Button
                                            onClick={() => handleDeleteBackup(backup.id, backup.label)}
                                            disabled={isCreatingBackup || isRestoringBackupId !== null}
                                            variant="outline"
                                            size="sm"
                                            className="h-8 px-2 border-red-500/30 hover:bg-red-500/10 text-red-500 text-[9px] font-black uppercase tracking-widest flex items-center gap-1"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </Button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                    </CardContent>
                  </Card>

                  {/* CONSULTAR MARCADORES DE BACKUP ESPECÍFICO */}
                  <Card className="bg-card border-2 border-border rounded-none shadow-xl">
                    <CardHeader className="border-b border-border bg-primary/5">
                      <CardTitle className="text-sm font-black uppercase tracking-wider text-foreground flex items-center gap-2">
                        <Search className="w-5 h-5 text-primary" /> Consultar Predicciones en un Respaldo
                      </CardTitle>
                      <CardDescription className="text-[10px] uppercase font-bold text-muted-foreground leading-relaxed">
                        Selecciona un respaldo específico, la quiniela, el jugador y una fecha de partidos para ver exactamente cuáles eran las predicciones que el usuario tenía guardadas en ese momento de la copia de seguridad.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 space-y-6">
                      
                      {/* Selectors grid */}
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {/* 1. Seleccionar Backup */}
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                            1. Seleccionar Respaldo
                          </label>
                          <select
                            value={selectedQueryBackupId}
                            onChange={(e) => {
                              const bId = e.target.value;
                              setSelectedQueryBackupId(bId);
                              const backup = backups.find(b => b.id === bId);
                              const snapshot = backup?.snapshot || {};
                              const leagues = snapshot.leagues || [];
                              if (leagues.length > 0) {
                                setSelectedQueryLeagueId(leagues[0].id);
                                const users = snapshot.users || [];
                                const firstLeague = leagues[0];
                                const leagueUsers = users.filter((u: any) => u.leagueId === firstLeague.id || (firstLeague.participants || []).includes(u.id));
                                if (leagueUsers.length > 0) {
                                  setSelectedQueryUserId(leagueUsers[0].id || leagueUsers[0].uid || '');
                                } else {
                                  setSelectedQueryUserId('');
                                }
                              } else {
                                setSelectedQueryLeagueId('');
                                setSelectedQueryUserId('');
                              }
                            }}
                            className="w-full bg-background border border-border px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary uppercase rounded-none h-11"
                          >
                            <option value="">-- SELECCIONA UN RESPALDO --</option>
                            {backups.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.label} ({new Date(b.createdAt).toLocaleDateString('es-ES')})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* 2. Seleccionar Quiniela / Liga */}
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                            2. Seleccionar Quiniela
                          </label>
                          <select
                            value={selectedQueryLeagueId}
                            disabled={!selectedQueryBackupId}
                            onChange={(e) => {
                              const lId = e.target.value;
                              setSelectedQueryLeagueId(lId);
                              const backup = backups.find(b => b.id === selectedQueryBackupId);
                              const snapshot = backup?.snapshot || {};
                              const leagues = snapshot.leagues || [];
                              const users = snapshot.users || [];
                              const selectedLeague = leagues.find((l: any) => l.id === lId);
                              const leagueUsers = users.filter((u: any) => u.leagueId === lId || (selectedLeague?.participants || []).includes(u.id));
                              if (leagueUsers.length > 0) {
                                setSelectedQueryUserId(leagueUsers[0].id || leagueUsers[0].uid || '');
                              } else {
                                setSelectedQueryUserId('');
                              }
                            }}
                            className="w-full bg-background border border-border px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary uppercase rounded-none h-11 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <option value="">-- SELECCIONA QUINIELA --</option>
                            {(backups.find(b => b.id === selectedQueryBackupId)?.snapshot?.leagues || []).map((l: any) => (
                              <option key={l.id} value={l.id}>
                                {l.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* 3. Seleccionar Jugador */}
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                            3. Seleccionar Jugador
                          </label>
                          <select
                            value={selectedQueryUserId}
                            disabled={!selectedQueryLeagueId}
                            onChange={(e) => setSelectedQueryUserId(e.target.value)}
                            className="w-full bg-background border border-border px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary uppercase rounded-none h-11 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <option value="">-- SELECCIONA JUGADOR --</option>
                            {(() => {
                              const backup = backups.find(b => b.id === selectedQueryBackupId);
                              const snapshot = backup?.snapshot || {};
                              const leagues = snapshot.leagues || [];
                              const users = snapshot.users || [];
                              const selectedLeague = leagues.find((l: any) => l.id === selectedQueryLeagueId);
                              const leagueUsers = users.filter((u: any) => u.leagueId === selectedQueryLeagueId || (selectedLeague?.participants || []).includes(u.id));
                              return leagueUsers.map((u: any) => (
                                <option key={u.id || u.uid} value={u.id || u.uid}>
                                  {u.displayName || u.name || 'Anónimo'} ({u.email || 'Sin correo'})
                                </option>
                              ));
                            })()}
                          </select>
                        </div>

                        {/* 4. Seleccionar Fecha */}
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                            4. Seleccionar Fecha de Partidos
                          </label>
                          <select
                            value={selectedQueryMatchDate}
                            onChange={(e) => setSelectedQueryMatchDate(e.target.value)}
                            className="w-full bg-background border border-border px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary uppercase rounded-none h-11"
                          >
                            <option value="">-- SELECCIONA FECHA --</option>
                            {Array.from(new Set(
                              apiMatches.map(m => {
                                if (!m.date) return '';
                                try {
                                  const d = new Date(m.date);
                                  const year = d.getFullYear();
                                  const month = String(d.getMonth() + 1).padStart(2, '0');
                                  const day = String(d.getDate()).padStart(2, '0');
                                  return `${year}-${month}-${day}`;
                                } catch {
                                  return '';
                                }
                              }).filter(Boolean)
                            )).sort().map((dateStr) => {
                              const dateObj = new Date(dateStr + 'T12:00:00');
                              const formattedDate = dateObj.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
                              return (
                                <option key={dateStr} value={dateStr}>
                                  {formattedDate.toUpperCase()} ({dateStr})
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      </div>

                      {/* Results display */}
                      <div className="pt-4 border-t border-border">
                        {!selectedQueryBackupId || !selectedQueryLeagueId || !selectedQueryUserId || !selectedQueryMatchDate ? (
                          <div className="p-8 border border-dashed border-border flex flex-col justify-center items-center text-center">
                            <Search className="w-6 h-6 text-muted-foreground mb-2" />
                            <h5 className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                              Faltan Parámetros por Seleccionar
                            </h5>
                            <p className="text-[9px] text-muted-foreground uppercase font-bold max-w-[400px] mt-1 leading-normal">
                              Por favor selecciona un respaldo, una quiniela, un jugador y una fecha de partidos para poder consultar y comparar sus marcadores guardados.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4 animate-in fade-in duration-300">
                            {/* Stats/Summary header of consultation */}
                            <div className="bg-primary/5 p-4 border border-border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                              <div>
                                <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground block">Consulta en Respaldo</span>
                                <h4 className="text-xs font-black text-foreground uppercase mt-0.5">
                                  {backups.find(b => b.id === selectedQueryBackupId)?.label}
                                </h4>
                              </div>
                              <div className="text-right">
                                <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground block">Jugador Consultando</span>
                                <span className="text-xs font-black text-primary uppercase">
                                  {(() => {
                                    const backup = backups.find(b => b.id === selectedQueryBackupId);
                                    const userObj = backup?.snapshot?.users?.find((u: any) => (u.id === selectedQueryUserId || u.uid === selectedQueryUserId));
                                    return userObj ? `${userObj.displayName || userObj.name || 'Anónimo'} (${userObj.email || ''})` : 'Usuario Desconocido';
                                  })()}
                                </span>
                              </div>
                            </div>

                            {/* List of matches with predictions */}
                            <div className="border border-border divide-y divide-border overflow-hidden">
                              {(() => {
                                const backup = backups.find(b => b.id === selectedQueryBackupId);
                                const snapshot = backup?.snapshot || {};
                                const predictions = snapshot.predictions || [];
                                const userPredictions = predictions.filter((p: any) => p.userId === selectedQueryUserId);

                                const livePreds = livePredictionsForQueryUser;

                                const matchesOnDate = apiMatches.filter(m => {
                                  if (!m.date) return false;
                                  try {
                                    const d = new Date(m.date);
                                    const year = d.getFullYear();
                                    const month = String(d.getMonth() + 1).padStart(2, '0');
                                    const day = String(d.getDate()).padStart(2, '0');
                                    const mDateStr = `${year}-${month}-${day}`;
                                    return mDateStr === selectedQueryMatchDate;
                                  } catch {
                                    return false;
                                  }
                                });

                                if (matchesOnDate.length === 0) {
                                  return (
                                    <div className="p-8 text-center text-[10px] font-black text-muted-foreground uppercase">
                                      No hay partidos programados para la fecha seleccionada ({selectedQueryMatchDate}).
                                    </div>
                                  );
                                }

                                return matchesOnDate.map((match) => {
                                  const pred = userPredictions.find((p: any) => p.matchId === match.id);
                                  const homeScore = pred?.homeScore !== undefined && pred?.homeScore !== null ? pred.homeScore : '-';
                                  const awayScore = pred?.awayScore !== undefined && pred?.awayScore !== null ? pred.awayScore : '-';

                                  const livePred = livePreds.find((p: any) => p.matchId === match.id);
                                  const liveHomeScore = livePred?.homeScore !== undefined && livePred?.homeScore !== null ? livePred.homeScore : '-';
                                  const liveAwayScore = livePred?.awayScore !== undefined && livePred?.awayScore !== null ? livePred.awayScore : '-';

                                  const hTeam = currentTeams.find(t => t.id === match.homeTeamId) || { name: 'Por definir', flag: '🏳️' };
                                  const aTeam = currentTeams.find(t => t.id === match.awayTeamId) || { name: 'Por definir', flag: '🏳️' };

                                  return (
                                    <div key={match.id} className="p-4 bg-muted/10 flex flex-col sm:flex-row items-center justify-between gap-4 hover:bg-muted/20 transition-colors">
                                      {/* Teams info */}
                                      <div className="flex items-center gap-3 w-full sm:w-1/2">
                                        <div className="flex flex-col items-start gap-1">
                                          <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Partido ID: {match.id}</span>
                                          <div className="flex items-center gap-2 animate-in slide-in-from-left duration-200">
                                            {hTeam.flag?.startsWith('http') ? (
                                              <img src={hTeam.flag} className="w-5 h-5 object-contain" referrerPolicy="no-referrer" />
                                            ) : (
                                              <span className="text-sm">{hTeam.flag}</span>
                                            )}
                                            <span className="text-xs font-black text-foreground uppercase">{hTeam.name}</span>
                                            <span className="text-[10px] font-black text-muted-foreground uppercase px-1">vs</span>
                                            {aTeam.flag?.startsWith('http') ? (
                                              <img src={aTeam.flag} className="w-5 h-5 object-contain" referrerPolicy="no-referrer" />
                                            ) : (
                                              <span className="text-sm">{aTeam.flag}</span>
                                            )}
                                            <span className="text-xs font-black text-foreground uppercase">{aTeam.name}</span>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Prediction in Backup vs Real result */}
                                      <div className="flex items-center gap-6 w-full sm:w-1/2 justify-between sm:justify-end">
                                        {/* Current/Today Prediction */}
                                        <div className="text-center">
                                          <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest block mb-1">Pronóstico Actual (Hoy)</span>
                                          <span className="bg-muted px-2.5 py-1 text-xs font-black text-foreground border border-border rounded-none">
                                            {livePred ? `${liveHomeScore} - ${liveAwayScore}` : 'SIN PRONÓSTICO'}
                                          </span>
                                        </div>

                                        {/* Prediction in Backup */}
                                        <div className="text-center">
                                          <span className="text-[8px] font-black text-primary uppercase tracking-widest block mb-1">Pronóstico en Respaldo</span>
                                          <span className="bg-primary/10 px-3 py-1 text-xs font-black text-primary border-2 border-primary/20 rounded-none animate-in scale-in duration-200">
                                            {pred ? `${homeScore} - ${awayScore}` : 'SIN PRONÓSTICO'}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                });
                              })()}
                            </div>
                          </div>
                        )}
                      </div>

                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="space-y-6 animate-in fade-in duration-300">
                  <Card className="bg-card border-2 border-border rounded-none">
                    <CardHeader className="border-b border-border bg-primary/5">
                      <CardTitle className="text-sm font-black uppercase tracking-wider text-foreground">
                        Configuración de Puntos Extras
                      </CardTitle>
                      <CardDescription className="text-[10px] uppercase font-bold text-muted-foreground leading-relaxed">
                        Define manualmente el Mejor Jugador y el Mejor Portero por competición (Mundial o Champions) una vez que los premios oficiales sean anunciados. Se aplicará de forma global y automática para todas las quinielas de esta competición.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6 border-b border-border">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                            Seleccionar Competición
                          </label>
                          <select
                            value={adminSelectedCompetition}
                            onChange={(e) => setAdminSelectedCompetition(e.target.value as 'WC' | 'CL')}
                            className="w-full bg-background border border-border px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary uppercase rounded-none h-11"
                          >
                            <option value="WC">🌎 Mundial / World Cup (WC)</option>
                            <option value="CL">🏆 Champions League (CL)</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-4 bg-primary/5 p-4 border border-border h-11 self-end">
                          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Competición Activa:</span>
                          <span className="text-xs font-black text-primary uppercase">
                            {adminSelectedCompetition === 'CL' ? '🏆 Champions League' : '🌎 Mundial / World Cup'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* MEJOR JUGADOR INPUT */}
                          <div className="space-y-3 bg-white/5 p-5 border border-border">
                            <div className="flex items-center gap-2 text-primary">
                              <Award className="w-5 h-5 text-primary" />
                              <h4 className="text-[12px] font-black uppercase tracking-wider text-foreground">
                                Mejor Jugador del Torneo ({adminSelectedCompetition === 'CL' ? 'Champions' : 'Mundial'})
                              </h4>
                            </div>
                            <p className="text-[10px] text-muted-foreground font-bold uppercase leading-relaxed">
                              Escoge de la lista oficial de jugadores activos en esta competición.
                            </p>
                            <SearchSelector
                              placeholder="Buscar Jugador..."
                              type="players"
                              competition={adminSelectedCompetition}
                              value={adminBestPlayer}
                              onChange={(val) => setAdminBestPlayer(val)}
                            />
                            {adminBestPlayer && (
                              <div className="mt-2 text-xs font-bold uppercase text-emerald-400">
                                Seleccionado: {adminBestPlayer.name} ({adminBestPlayer.team || 'Sin equipo'})
                              </div>
                            )}
                          </div>

                          {/* MEJOR PORTERO INPUT */}
                          {adminSelectedCompetition === 'WC' ? (
                            <div className="space-y-3 bg-white/5 p-5 border border-border">
                              <div className="flex items-center gap-2 text-primary">
                                <Shield className="w-5 h-5 text-primary" />
                                <h4 className="text-[12px] font-black uppercase tracking-wider text-foreground">
                                  Mejor Portero del Torneo (Mundial)
                                </h4>
                              </div>
                              <p className="text-[10px] text-muted-foreground font-bold uppercase leading-relaxed">
                                Escoge el mejor guardameta de la lista de jugadores de la competición.
                              </p>
                              <SearchSelector
                                placeholder="Buscar Portero..."
                                type="players"
                                competition={adminSelectedCompetition}
                                value={adminBestGoalkeeper}
                                onChange={(val) => setAdminBestGoalkeeper(val)}
                              />
                              {adminBestGoalkeeper && (
                                <div className="mt-2 text-xs font-bold uppercase text-emerald-400">
                                  Seleccionado: {adminBestGoalkeeper.name} ({adminBestGoalkeeper.team || 'Sin equipo'})
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-3 bg-white/10 p-5 border border-dashed border-border flex flex-col justify-center items-center text-center">
                              <Shield className="w-8 h-8 text-muted-foreground mb-2" />
                              <h4 className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                                Sin Mejor Portero
                              </h4>
                              <p className="text-[9px] text-muted-foreground uppercase font-bold max-w-[250px] mt-1 leading-normal">
                                La competición Champions League no incluye la predicción de Mejor Portero de forma individual.
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="pt-4 border-t border-border flex justify-end">
                          <Button
                            onClick={handleSaveAdminExtraPoints}
                            disabled={isSavingExtraPoints}
                            className="h-12 px-10 text-[10px] font-black uppercase tracking-widest bg-primary hover:bg-primary/95 text-primary-foreground shadow-lg shadow-primary/20 flex items-center gap-2"
                          >
                            <Save className="w-4 h-4" />
                            {isSavingExtraPoints ? 'GUARDANDO...' : 'GUARDAR'}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-12 max-w-5xl mx-auto py-8">
              <div className="flex items-center justify-between gap-4 pb-8 border-b border-border">
                <div className="space-y-2">
                  <h2 className="text-[24px] font-black uppercase tracking-tight text-primary">Mis Quinielas</h2>
                </div>
                <div className="flex gap-3">
                  <div className="relative group">
                     <Button 
                      onClick={() => setIsCreatingLeague(true)} 
                      className="h-9 text-[10px] font-black uppercase tracking-widest px-4 shadow-lg shadow-primary/20 flex items-center gap-1.5"
                      disabled={leagues.filter(l => l.creatorId === user?.uid).length >= maxLeaguesAllowed}
                    >
                      <Plus className="w-3.5 h-3.5" /> Crear
                    </Button>
                    {leagues.filter(l => l.creatorId === user?.uid).length >= maxLeaguesAllowed && (
                      <div className="absolute bottom-full right-0 mb-2 bg-purple text-white text-[9px] font-black uppercase px-2 py-1 whitespace-nowrap hidden group-hover:block z-10">
                        Límite de {maxLeaguesAllowed} quinielas alcanzado
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {isCreatingLeague && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-card border-4 border-primary p-10 space-y-8 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rotate-45 translate-x-16 -translate-y-16" />
                <div className="space-y-3 relative">
                  <span className="text-[11px] font-black uppercase text-primary tracking-[0.3em]">Nueva Competición</span>
                  <div className="flex justify-between items-end">
                    <h3 className="text-2xl font-black uppercase tracking-tight">Nueva Quiniela</h3>
                    <span className="text-[10px] font-mono text-muted-foreground font-bold tracking-wider mb-1">
                      {newLeagueName.length}/10 CARACTERES
                    </span>
                  </div>
                  <Input 
                    placeholder="NOMBRE (EJ: MI LIGA)" 
                    value={newLeagueName}
                    onChange={(e) => {
                      if (e.target.value.length <= 10) {
                        setNewLeagueName(e.target.value);
                      }
                    }}
                    maxLength={10}
                    className="h-16 text-[18px] font-black uppercase tracking-tight bg-background border-2 border-border focus:border-primary transition-all rounded-none"
                  />
                </div>

                <div className="space-y-4 relative">
                  <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Selecciona el Torneo</span>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      onClick={() => setNewLeagueCompetition('WC')}
                      className={cn(
                        "p-6 border-2 transition-all flex flex-col items-center gap-3",
                        newLeagueCompetition === 'WC' 
                          ? "border-primary bg-primary/10 shadow-[0_0_20px_rgba(237,28,36,0.1)]" 
                          : "border-border hover:border-primary/50 opacity-50 grayscale hover:grayscale-0"
                      )}
                    >
                      <Trophy className={cn("w-8 h-8", newLeagueCompetition === 'WC' ? "text-primary" : "text-muted-foreground")} />
                      <div className="flex flex-col items-center">
                        <span className="text-[12px] font-black uppercase tracking-tight">Copa del Mundo</span>
                        <span className="text-[9px] font-bold text-muted-foreground uppercase">Mundial 2026</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled
                      className="p-6 border-2 border-dashed border-border flex flex-col items-center justify-center gap-3 opacity-40 cursor-not-allowed relative w-full"
                    >
                      <Trophy className="w-8 h-8 rotate-12 text-muted-foreground" />
                      <div className="flex flex-col items-center">
                        <span className="text-[12px] font-black uppercase tracking-tight text-muted-foreground">Champions League</span>
                        <span className="text-[9px] font-bold text-muted-foreground uppercase">Edición 24/25</span>
                        <span className="mt-2 text-[8px] font-black text-amber-500 bg-amber-500/10 px-1.5 py-0.5 uppercase tracking-widest">FINALIZADA</span>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="flex gap-4 relative">
                  <Button 
                    onClick={handleCreateLeague} 
                    className="flex-1 h-14 text-[12px] font-black uppercase tracking-widest"
                  >
                    Crear Quiniela
                  </Button>
                  <Button 
                    variant="ghost" 
                    onClick={() => setIsCreatingLeague(false)}
                    className="flex-1 h-14 text-[12px] font-black uppercase tracking-widest"
                  >
                    Cerrar
                  </Button>
                </div>
              </motion.div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {leagues.length > 0 ? (
                leagues.map((league) => (
                  <Card 
                    key={league.id} 
                    className="group relative bg-card border-2 border-border rounded-none overflow-hidden hover:border-primary transition-all flex flex-col cursor-pointer"
                    onClick={() => setSelectedLeagueId(league.id)}
                  >
                    <div className="absolute top-0 left-0 w-full h-1 bg-primary scale-x-0 group-hover:scale-x-100 transition-transform origin-left" />
                    <CardHeader className="p-5 pb-3">
                      <div className="flex justify-between items-center mb-3">
                        <div className="p-2 bg-primary/5 rounded-none border border-primary/20">
                          <Users className="w-4 h-4 text-primary" />
                        </div>
                        {league.creatorId === user?.uid && (
                          <Badge className="bg-primary text-white text-[8px] font-black uppercase px-2 py-0.5 rounded-none">Admin</Badge>
                        )}
                      </div>
                      <CardTitle className="text-[16px] font-black uppercase tracking-tight leading-tight group-hover:text-primary transition-colors truncate">{league.name}</CardTitle>
                      <div className="flex flex-wrap gap-1.5 pt-2">
                        <Badge variant="outline" className={cn(
                          "rounded-none text-[9px] font-black uppercase px-1.5 py-0.5",
                          league.competition === 'CL' ? "border-sky-500/50 text-sky-500 bg-sky-500/5" : "border-primary/50 text-primary bg-primary/5"
                        )}>
                          {league.competition === 'CL' ? '🏆 UCL' : '🌎 Mundial'}
                        </Badge>
                        <Badge variant="secondary" className="rounded-none text-[10.5px] font-black uppercase px-2 py-0.5 bg-muted/50 text-muted-foreground border-none">
                          {league.memberUids.filter((id: string) => id !== league.creatorId).length} Participantes
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="p-5 pt-0 flex-1 flex flex-col justify-end">
                      <Button className="w-full h-9 text-[9px] font-black uppercase tracking-widest mt-3 bg-transparent border-2 border-primary text-primary hover:bg-primary hover:text-white transition-all">
                        Ver Quiniela
                      </Button>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <div className="col-span-full py-32 text-center border-4 border-dashed border-border/50">
                  <div className="bg-muted w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Users className="w-10 h-10 text-muted-foreground/30" />
                  </div>
                  <p className="text-[14px] font-black uppercase tracking-[0.3em] text-muted-foreground mb-8">No tienes quinielas activas</p>
                  <Button onClick={() => setIsCreatingLeague(true)} size="lg" className="h-14 text-[12px] font-black uppercase tracking-widest px-12 shadow-xl shadow-primary/30">
                    Empezar mi primera Quiniela
                  </Button>
                </div>
              )}
            </div>
          </div>
        )
      ) : (
          <>
            <div className="flex items-center justify-between border-b border-border pt-[5px] pb-[5px]">
              <div className="flex items-center gap-4">
                 <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleProtectedAction(handleGoBack)}
                  className="h-10 w-10 p-0 border-2 border-primary/50 text-primary bg-primary/10 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all flex items-center justify-center shadow-md scale-105"
                >
                  <ChevronLeft className="size-7" strokeWidth={3.5} />
                </Button>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => handleProtectedAction(() => {
                        setActiveTab('leaderboard');
                        setPredictionsEditMode(false);
                      })}
                      disabled={activeTab === 'leaderboard' && !predictionsEditMode}
                      className={cn(
                        "text-[14px] sm:text-[18px] font-black uppercase tracking-tight transition-colors",
                        (activeTab !== 'leaderboard' || predictionsEditMode) ? "text-muted-foreground hover:text-primary cursor-pointer" : "text-foreground"
                      )}
                    >
                      {activeLeague?.name}
                    </button>
                    {activeTab === 'settings' && (
                      <>
                        <ChevronRight className="w-5 h-5 text-muted-foreground/80" strokeWidth={3} />
                        <span className="text-[14px] sm:text-[18px] font-black uppercase tracking-tight text-primary">Configuración</span>
                      </>
                    )}
                    {predictionsEditMode && (
                      <>
                        <ChevronRight className="w-5 h-5 text-muted-foreground/80" strokeWidth={3} />
                        <span className="text-[14px] sm:text-[18px] font-black uppercase tracking-tight text-primary">
                          Perfil Usuario
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {user && !predictionsEditMode && (
                <div className="flex items-center gap-4">
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => {
                      setActiveTab('settings');
                      if (selectedLeague) setEditLeagueName(selectedLeague.name);
                    }}
                    className="h-9 text-[10px] font-black uppercase px-2.5 sm:px-4 flex items-center gap-1.5 sm:gap-2 border-border hover:bg-white/5 transition-all"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Configurar</span>
                  </Button>
                </div>
              )}
            </div>

            {!predictionsEditMode && activeTab !== 'settings' && (
              <div className="grid grid-cols-4 border-b border-border w-full">
                <button
                  onClick={async () => {
                    const isUpToDate = await verifyLatestVersion();
                    if (isUpToDate) setActiveTab('leaderboard');
                  }}
                  className={cn(
                    "px-2 sm:px-8 py-3 sm:py-4 text-[10px] sm:text-[12px] font-black uppercase tracking-wider sm:tracking-[0.2em] transition-all border-b-2 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 w-full",
                    activeTab === 'leaderboard' 
                      ? "border-primary text-primary" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Users className="w-6 h-6" />
                  <span className="hidden sm:inline text-[8px] sm:text-[12px] text-center">Ranking</span>
                </button>
                <button
                  onClick={async () => {
                    const isUpToDate = await verifyLatestVersion();
                    if (isUpToDate) setActiveTab('noticias');
                  }}
                  className={cn(
                    "px-2 sm:px-8 py-3 sm:py-4 text-[10px] sm:text-[12px] font-black uppercase tracking-wider sm:tracking-[0.2em] transition-all border-b-2 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 w-full",
                    activeTab === 'noticias' 
                      ? "border-primary text-primary" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Newspaper className="w-6 h-6" />
                  <span className="hidden sm:inline text-[8px] sm:text-[12px] text-center">Noticias</span>
                </button>
                <button
                  onClick={async () => {
                    const isUpToDate = await verifyLatestVersion();
                    if (isUpToDate) setActiveTab('resultados');
                  }}
                  className={cn(
                    "px-2 sm:px-8 py-3 sm:py-4 text-[10px] sm:text-[12px] font-black uppercase tracking-wider sm:tracking-[0.2em] transition-all border-b-2 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 w-full",
                    activeTab === 'resultados' 
                      ? "border-primary text-primary" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Trophy className="w-6 h-6" />
                  <span className="hidden sm:inline text-[8px] sm:text-[12px] text-center">Resultados</span>
                </button>
                <button
                  onClick={async () => {
                    const isUpToDate = await verifyLatestVersion();
                    if (isUpToDate) setActiveTab('estadisticas');
                  }}
                  className={cn(
                    "px-2 sm:px-8 py-3 sm:py-4 text-[10px] sm:text-[12px] font-black uppercase tracking-wider sm:tracking-[0.2em] transition-all border-b-2 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 w-full",
                    activeTab === 'estadisticas' 
                      ? "border-primary text-primary" 
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <BarChart2 className="w-6 h-6" />
                  <span className="hidden sm:inline text-[8px] sm:text-[12px] text-center">Estadísticas</span>
                </button>
              </div>
            )}

            {predictionsEditMode ? (
              <div className="w-full space-y-6">
                
                {/* Sticky Matchday navigation */}
                <div 
                  className="sticky z-30 bg-background/95 backdrop-blur-md py-[3px] mb-0 shadow-[0_10px_10px_-10px_rgba(0,0,0,0.5)] border-b border-border/10 -mx-6 px-6 lg:-mx-16 lg:px-16 flex items-center justify-center gap-4"
                  style={{ top: `${headerHeight}px` }}
                >
                  <div className="h-[1px] flex-1 bg-border/40" />
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex items-center gap-4">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        disabled={matchdays.indexOf(viewingMatchday) <= 0}
                        onClick={async () => {
                          const isUpToDate = await verifyLatestVersion();
                          if (!isUpToDate) return;
                          const currentIndex = matchdays.indexOf(viewingMatchday);
                          if (currentIndex > 0) {
                            setViewingMatchday(matchdays[currentIndex - 1]);
                          }
                        }}
                        className="h-10 w-10 p-0 border-2 border-sky-500/80 bg-sky-500/10 text-sky-400 hover:bg-sky-600 hover:text-white shadow-sm hover:scale-105 active:scale-95 transition-all disabled:opacity-20 cursor-pointer"
                      >
                        <ChevronLeft className="size-7" strokeWidth={3.5} />
                      </Button>
                      
                      <span className="text-[10px] sm:text-[12px] font-black text-sky-400 uppercase tracking-[0.2em] px-10 py-2 border-2 border-sky-500/40 bg-sky-500/5 min-w-[205px] sm:min-w-[230px] text-center block relative overflow-hidden rounded-md shadow-sm">
                        {getMatchdayLabel(viewingMatchday)}
                        {viewingMatchday === currentMatchday && (
                          <span className="absolute top-0 left-0 h-full flex items-center pl-4">
                            <span className="text-[8px] font-black tracking-widest text-[#FFD700] animate-pulse">ACTUAL</span>
                          </span>
                        )}
                      </span>

                      <Button 
                        variant="outline" 
                        size="sm" 
                        disabled={matchdays.indexOf(viewingMatchday) === -1 || matchdays.indexOf(viewingMatchday) >= matchdays.length - 1}
                        onClick={async () => {
                          const isUpToDate = await verifyLatestVersion();
                          if (!isUpToDate) return;
                          const currentIndex = matchdays.indexOf(viewingMatchday);
                          if (currentIndex !== -1 && currentIndex < matchdays.length - 1) {
                            setViewingMatchday(matchdays[currentIndex + 1]);
                          }
                          if (!hasClickedNextMatchday) {
                            const newClicked = { ...clickedParticipants, [currentViewedId]: true };
                            setClickedParticipants(newClicked);
                            try {
                              localStorage.setItem('wc_clicked_next_by_participant', JSON.stringify(newClicked));
                            } catch (e) {
                              console.error(e);
                            }
                          }
                        }}
                        className={cn(
                          "h-10 w-10 p-0 border-2 shadow-sm hover:scale-105 active:scale-95 transition-all disabled:opacity-20 cursor-pointer",
                          !hasClickedNextMatchday 
                            ? "border-sky-500 bg-transparent text-sky-400 animate-pulse hover:bg-sky-500/10" 
                            : "border-2 border-sky-500/80 bg-sky-500/10 text-sky-400 hover:bg-sky-600 hover:text-white"
                        )}
                      >
                        <ChevronRight className="size-7" strokeWidth={3.5} />
                      </Button>
                    </div>
                  </div>
                  <div className="h-[1px] flex-1 bg-border/40" />
                </div>

                <div className={cn(
                  "grid gap-16 w-full",
                  user ? "grid-cols-1 max-w-5xl mx-auto" : "grid-cols-1 lg:grid-cols-[1fr_350px]"
                )}>
                {/* Left Column: Matches */}
                <div className="space-y-6">
                  <div className="flex flex-row items-center justify-between gap-4 pt-2 pb-[7px] border-b border-border/20 -mb-[3px]">
                    <div className="flex items-center gap-4 min-w-0">
                      {canEditActive && activeParticipantId && !predictionsReadOnly ? (
                        <button
                          type="button"
                          onClick={() => setIsAvatarPickerOpen(!isAvatarPickerOpen)}
                          className="p-1 hover:bg-muted/20 border border-transparent hover:border-border/30 transition-all rounded-full cursor-pointer group active:scale-95 relative shrink-0"
                          title="Haz clic para seleccionar tu avatar"
                        >
                          <div className="relative">
                            <img 
                              src={participants.find(p => p.uid === activeParticipantId)?.photoURL || getAvatarForUser(participants.find(p => p.uid === activeParticipantId)?.displayName || 'Anónimo')} 
                              className={cn(
                                "w-11 h-11 rounded-full border-2 bg-zinc-800 transition-transform",
                                isAvatarPickerOpen ? "border-primary scale-105" : "border-border hover:border-primary/50"
                              )} 
                              referrerPolicy="no-referrer" 
                            />
                            <span className="absolute bottom-0 right-0 bg-primary text-black text-[7px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-md">
                              ▼
                            </span>
                          </div>
                        </button>
                      ) : (
                        activeParticipantId && (
                          <div className="relative p-1 shrink-0">
                            <img 
                              src={participants.find(p => p.uid === activeParticipantId)?.photoURL || getAvatarForUser(participants.find(p => p.uid === activeParticipantId)?.displayName || 'Anónimo')} 
                              className="w-11 h-11 rounded-full border-2 border-border bg-zinc-800" 
                              referrerPolicy="no-referrer" 
                            />
                          </div>
                        )
                      )}

                      <div className="flex flex-col min-w-0">
                        <h2 className="text-sm sm:text-base font-black text-foreground uppercase tracking-wider truncate">
                          {participants.find(p => p.uid === activeParticipantId)?.displayName || 'Cargando...'}
                        </h2>
                        {(() => {
                          const p = participants.find(pi => pi.uid === activeParticipantId);
                          const isUnlocked = activeParticipantId && unlockedParticipants[activeParticipantId];
                          const showCode = isApprovedAdmin || isUnlocked;
                          
                          if (!p || !showCode) return null;
                          
                          return (
                            <div className="flex items-center gap-1.5 font-mono text-xs sm:text-[13px] text-muted-foreground uppercase font-black mt-1">
                              <span>CLAVE:</span>
                              <span className="text-foreground">
                                {p.accessCode || 'SIN CLAVE'}
                              </span>
                              {isApprovedAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyAccessCode(p)}
                                  className="ml-2 h-7 w-7 bg-primary/10 hover:bg-primary text-primary hover:text-black border border-primary/20 hover:border-primary rounded-none flex items-center justify-center transition-all cursor-pointer shadow-sm hover:shadow-md shrink-0"
                                  title={p.accessCode ? "Compartir información de acceso" : "Generar y compartir información de acceso"}
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Botón único de edición de perfil si es admin o usuario identificado */}
                      {(isApprovedAdmin || canEditActive) && activeParticipantId && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const p = participants.find(pi => pi.uid === activeParticipantId);
                            if (p) {
                              setModalProfileName(p.displayName || '');
                              setModalProfileCode(p.accessCode || '');
                              setIsProfileModalOpen(true);
                            }
                          }}
                          className="h-8 text-[10px] font-black uppercase tracking-widest px-3 border-border hover:bg-white/5 rounded-none flex items-center gap-1.5"
                        >
                          <Edit className="w-3 h-3 text-primary" />
                          <span>Perfil</span>
                        </Button>
                      )}

                      {/* Botón para usuario que aún no se ha autenticado con su código */}
                      {!isApprovedAdmin && activeParticipantId && !unlockedParticipants[activeParticipantId] && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setPinModalTargetId(activeParticipantId);
                            setPinInput('');
                            setIsPinModalOpen(true);
                          }}
                          className="h-8 text-[9px] font-black uppercase tracking-wider px-2.5 border-primary/45 text-primary hover:bg-primary/10 rounded-none flex items-center gap-1.5"
                          title="Habilitar edición de tus pronósticos"
                        >
                          <Lock className="w-3 h-3 text-primary" />
                          <span>Editar</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {canEditActive && activeParticipantId && isAvatarPickerOpen && (
                    <div className="border border-border/30 bg-card/10 p-4 animate-in fade-in slide-in-from-top-1 duration-200">
                      <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 justify-items-center">
                        {AVATARS_LIST.map((avatar) => {
                          const avUrl = avatar.url;
                          const isSelected = participants.find(p => p.uid === activeParticipantId)?.photoURL === avUrl;
                          return (
                            <button
                              key={avatar.name}
                              type="button"
                              onClick={async () => {
                                try {
                                  const pRef = doc(db, 'users', activeParticipantId);
                                  await updateDoc(pRef, { photoURL: avUrl, appVersion: APP_VERSION });
                                  toast.success('¡Avatar actualizado!');
                                } catch (error) {
                                  console.error("Error al actualizar el avatar:", error);
                                  toast.error('Error al guardar el avatar');
                                }
                              }}
                              className={cn(
                                "relative p-1 border-2 transition-all hover:scale-110 flex items-center justify-center rounded-full overflow-hidden bg-zinc-800 w-10 h-10 shadow-sm",
                                isSelected 
                                  ? "border-primary bg-primary/20 scale-105" 
                                  : "border-border hover:border-primary/50"
                              )}
                            >
                              <img src={avUrl} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" alt={avatar.name} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-white/30 my-2 w-full" />

                  <div className="grid grid-cols-1 gap-12 mb-6">
                     {[viewingMatchday].map(day => (
                       <div key={day} className="space-y-6 mt-[5px] mb-[14px]">
                    <div className="flex items-center justify-between pt-[5px] pb-0 bg-transparent">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                          {activeLeague?.configType === 'C' ? 'Próximo cierre de partido:' : 'Inicio de jornada:'} <span className={`text-primary font-black text-[11px] ml-1 ${day === currentMatchday ? "animate-pulse" : ""}`}>{getTimeUntilPhase(day)}</span>
                        </span>
                      </div>
                      {!predictionsReadOnly && (
                        <Button 
                          onClick={handleSavePredictions}
                          disabled={!hasUnsavedChanges || isSyncing || isPredictionsLoading}
                          className="bg-sky-600 hover:bg-sky-700 text-white uppercase text-[10px] font-black tracking-widest px-4 h-9 w-fit shadow-[0_0_20px_rgba(2,132,199,0.2)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                        >
                          {isSyncing ? 'Guardando...' : (isPredictionsLoading ? 'Cargando...' : 'Guardar')}
                        </Button>
                      )}
                    </div>
                    
                    {day === 0 && (() => {
                      const finalMatch = currentMatches.find(m => (m.group || '').toLowerCase() === 'final') ||
                        currentMatches.find(m => (m.matchday === 8 || m.matchday === 17) && !(m.group || '').toLowerCase().includes('third') && !(m.group || '').toLowerCase().includes('tercer'));
                      const isFinalFinished = finalMatch ? (
                        isSimulationMode 
                          ? new Date(finalMatch.date) < new Date(simulatedDate)
                          : (['FINISHED', 'FT', 'AWARDED'].includes(finalMatch.status || '') || (apiMatches.length === 0 && new Date(finalMatch.date) < new Date()))
                      ) : false;

                      let actualChampionId = '';
                      if (isFinalFinished && finalMatch) {
                        if (finalMatch.actualHomeScore !== null && finalMatch.actualAwayScore !== null) {
                          if (finalMatch.actualHomeScore > finalMatch.actualAwayScore) {
                            actualChampionId = finalMatch.homeTeamId || '';
                          } else if (finalMatch.actualAwayScore > finalMatch.actualHomeScore) {
                            actualChampionId = finalMatch.awayTeamId || '';
                          } else {
                            let val = 0;
                            for (let i = 0; i < finalMatch.id.length; i++) {
                              val += finalMatch.id.charCodeAt(i);
                            }
                            actualChampionId = (val % 2 === 0 ? finalMatch.homeTeamId : finalMatch.awayTeamId) || '';
                          }
                        }
                      }

                      let actualRunnerUpId = '';
                      if (isFinalFinished && finalMatch && actualChampionId) {
                        actualRunnerUpId = finalMatch.homeTeamId === actualChampionId
                          ? (finalMatch.awayTeamId || '')
                          : (finalMatch.homeTeamId || '');
                      }

                      const thirdPlaceMatch = currentMatches.find(m => 
                        (m.group || '').toLowerCase().includes('tercer') || 
                        (m.group || '').toLowerCase().includes('third') || 
                        m.id.endsWith('_m64') || 
                        m.id === 'm537389'
                      );
                      const isThirdFinished = thirdPlaceMatch ? (
                        isSimulationMode 
                          ? new Date(thirdPlaceMatch.date) < new Date(simulatedDate)
                          : (['FINISHED', 'FT', 'AWARDED'].includes(thirdPlaceMatch.status || '') || (apiMatches.length === 0 && new Date(thirdPlaceMatch.date) < new Date()))
                      ) : false;

                      let actualThirdPlaceId = '';
                      if (isThirdFinished && thirdPlaceMatch) {
                        if (thirdPlaceMatch.actualHomeScore !== null && thirdPlaceMatch.actualAwayScore !== null) {
                          if (thirdPlaceMatch.actualHomeScore > thirdPlaceMatch.actualAwayScore) {
                            actualThirdPlaceId = thirdPlaceMatch.homeTeamId || '';
                          } else if (thirdPlaceMatch.actualAwayScore > thirdPlaceMatch.actualHomeScore) {
                            actualThirdPlaceId = thirdPlaceMatch.awayTeamId || '';
                          } else {
                            let val = 0;
                            for (let i = 0; i < thirdPlaceMatch.id.length; i++) {
                              val += thirdPlaceMatch.id.charCodeAt(i);
                            }
                            actualThirdPlaceId = (val % 2 === 0 ? thirdPlaceMatch.homeTeamId : thirdPlaceMatch.awayTeamId) || '';
                          }
                        }
                      }

                      const champTeam = actualChampionId ? currentTeams.find(t => t.id === actualChampionId) : null;
                      const runnerUpTeam = actualRunnerUpId ? currentTeams.find(t => t.id === actualRunnerUpId) : null;
                      const thirdPlaceTeam = actualThirdPlaceId ? currentTeams.find(t => t.id === actualThirdPlaceId) : null;

                      let actualTopScorers: string[] = [];
                      if (isFinalFinished && currentScorers && currentScorers.length > 0) {
                        const maxGoals = Math.max(...currentScorers.map(s => s.goals || 0));
                        if (maxGoals > 0) {
                          actualTopScorers = currentScorers
                            .filter(s => s.goals === maxGoals)
                            .map(s => (s.player?.name || '').toLowerCase().trim());
                        }
                      }

                      const topScorersList = isFinalFinished && currentScorers && currentScorers.length > 0
                        ? (() => {
                            const maxGoals = Math.max(...currentScorers.map(s => s.goals || 0));
                            return maxGoals > 0 ? currentScorers.filter(s => s.goals === maxGoals) : [];
                          })()
                        : [];

                      const currentCompConfig = compConfigs[activeLeague?.competition || 'WC'];
                      const activeLeagueBestPlayerName = currentCompConfig?.actualBestPlayerName;
                      const activeLeagueBestGoalkeeperName = currentCompConfig?.actualBestGoalkeeperName;

                      const userMatchedChampion = championPrediction?.championTeamId && (championPrediction.championTeamId === actualChampionId);
                      const userMatchedRunnerUp = runnerUpPrediction?.championTeamId && (runnerUpPrediction.championTeamId === actualRunnerUpId);
                      const userMatchedThirdPlace = thirdPlacePrediction?.championTeamId && (thirdPlacePrediction.championTeamId === actualThirdPlaceId);
                      const userMatchedScorer = scorerPrediction?.scorerPlayerName && actualTopScorers.includes(scorerPrediction.scorerPlayerName.toLowerCase().trim());
                      const userMatchedBestPlayer = bestPlayerPrediction?.scorerPlayerName && 
                        activeLeagueBestPlayerName && 
                        (bestPlayerPrediction.scorerPlayerName.toLowerCase().trim() === activeLeagueBestPlayerName.toLowerCase().trim());
                      const userMatchedBestGoalkeeper = bestGoalkeeperPrediction?.scorerPlayerName && 
                        activeLeagueBestGoalkeeperName && 
                        (bestGoalkeeperPrediction.scorerPlayerName.toLowerCase().trim() === activeLeagueBestGoalkeeperName.toLowerCase().trim());

                      return (
                        <div className="space-y-4 pt-4 mb-8">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {/* Campéon Mundial Box */}
                            <div className="bg-card border border-border overflow-visible rounded-none relative p-6 space-y-6 z-10 focus-within:z-20">
                              <div className="absolute top-0 left-0 w-1.5 h-full bg-[#FFD700]" />
                              <div className="flex items-center gap-3">
                                <Trophy className="w-5 h-5 text-[#FFD700]" />
                                <div>
                                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                                    Pronóstico Campeón Mundial
                                  </h3>
                                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                                    {activeLeague?.competition === 'CL' ? '¿Quién ganará la Champions?' : '¿Quién ganará el Mundial 2026?'}
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-4">
                                {isJornada0Censored ? (
                                  <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900/40 border border-dashed border-border text-muted-foreground/60 rounded-none text-xs font-black tracking-widest uppercase select-none w-full h-11 justify-center">
                                    <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
                                    <span>Pronóstico Oculto</span>
                                  </div>
                                ) : (
                                  <SearchSelector
                                    placeholder="Buscar país..."
                                    type="teams"
                                    competition={activeLeague?.competition || 'WC'}
                                    value={
                                      championPrediction?.championTeamId ? {
                                        id: championPrediction.championTeamId,
                                        name: championPrediction.championTeamName || '',
                                        flag: championPrediction.championTeamFlag || ''
                                      } : null
                                    }
                                    disabled={(isJornada0Locked && !isSuperAdmin) || predictionsReadOnly || !canEditActive}
                                    onChange={(val) => {
                                      setChampionPrediction(val ? {
                                        matchId: 'world_champion',
                                        homeScore: null,
                                        awayScore: null,
                                        championTeamId: val.id,
                                        championTeamName: val.name,
                                        championTeamFlag: val.flag
                                      } : {
                                        matchId: 'world_champion',
                                        homeScore: null,
                                        awayScore: null,
                                        championTeamId: null,
                                        championTeamName: null,
                                        championTeamFlag: null
                                      });
                                      setHasUnsavedChanges(true);
                                    }}
                                  />
                                )}
                              </div>

                              {isFinalFinished && (
                                <div className="mt-4 p-4 border rounded-none bg-primary/10 border-primary/20 space-y-2 text-left animate-in fade-in">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase text-muted-foreground/80 tracking-wider">Campeón Oficial:</span>
                                    {userMatchedChampion ? (
                                      <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-lime/10 border-lime/20 text-lime">
                                        +5 PTS (ACERTADO)
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-red-500/5 border-red-500/15 text-red-400/80">
                                        0 PTS
                                      </span>
                                    )}
                                  </div>
                                  {champTeam ? (
                                    <div className="flex items-center gap-2">
                                      {champTeam.flag?.startsWith('http') ? (
                                        <img src={champTeam.flag} alt="" className="w-5 h-5 object-contain" referrerPolicy="no-referrer" />
                                      ) : (
                                        <span className="text-xl">{champTeam.flag}</span>
                                      )}
                                      <span className="text-xs font-black uppercase text-white">{champTeam.name}</span>
                                    </div>
                                  ) : (
                                    <span className="text-xs font-black text-muted-foreground uppercase">Por definir</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Subcampeón Mundial (2do Lugar) Box */}
                            <div className="bg-card border border-border overflow-visible rounded-none relative p-6 space-y-6 z-10 focus-within:z-20">
                              <div className="absolute top-0 left-0 w-1.5 h-full bg-[#C0C0C0]" />
                              <div className="flex items-center gap-3">
                                <Trophy className="w-5 h-5 text-[#C0C0C0]" />
                                <div>
                                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                                    Pronóstico Subcampeón (2do Lugar)
                                  </h3>
                                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                                    ¿Quién quedará en segundo lugar del torneo?
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-4">
                                {isJornada0Censored ? (
                                  <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900/40 border border-dashed border-border text-muted-foreground/60 rounded-none text-xs font-black tracking-widest uppercase select-none w-full h-11 justify-center">
                                    <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
                                    <span>Pronóstico Oculto</span>
                                  </div>
                                ) : (
                                  <SearchSelector
                                    placeholder="Buscar país..."
                                    type="teams"
                                    competition={activeLeague?.competition || 'WC'}
                                    value={
                                      runnerUpPrediction?.championTeamId ? {
                                        id: runnerUpPrediction.championTeamId,
                                        name: runnerUpPrediction.championTeamName || '',
                                        flag: runnerUpPrediction.championTeamFlag || ''
                                      } : null
                                    }
                                    disabled={(isJornada0Locked && !isSuperAdmin) || predictionsReadOnly || !canEditActive}
                                    onChange={(val) => {
                                      setRunnerUpPrediction(val ? {
                                        matchId: 'runner_up',
                                        homeScore: null,
                                        awayScore: null,
                                        championTeamId: val.id,
                                        championTeamName: val.name,
                                        championTeamFlag: val.flag
                                      } : {
                                        matchId: 'runner_up',
                                        homeScore: null,
                                        awayScore: null,
                                        championTeamId: null,
                                        championTeamName: null,
                                        championTeamFlag: null
                                      });
                                      setHasUnsavedChanges(true);
                                    }}
                                  />
                                )}
                              </div>

                              {isFinalFinished && (
                                <div className="mt-4 p-4 border rounded-none bg-primary/10 border-primary/20 space-y-2 text-left animate-in fade-in">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase text-muted-foreground/80 tracking-wider">Subcampeón Oficial:</span>
                                    {userMatchedRunnerUp ? (
                                      <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-lime/10 border-lime/20 text-lime">
                                        +3 PTS (ACERTADO)
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-red-500/5 border-red-500/15 text-red-400/80">
                                        0 PTS
                                      </span>
                                    )}
                                  </div>
                                  {runnerUpTeam ? (
                                    <div className="flex items-center gap-2">
                                      {runnerUpTeam.flag?.startsWith('http') ? (
                                        <img src={runnerUpTeam.flag} alt="" className="w-5 h-5 object-contain" referrerPolicy="no-referrer" />
                                      ) : (
                                        <span className="text-xl">{runnerUpTeam.flag}</span>
                                      )}
                                      <span className="text-xs font-black uppercase text-white">{runnerUpTeam.name}</span>
                                    </div>
                                  ) : (
                                    <span className="text-xs font-black text-muted-foreground uppercase">Por definir</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Tercer Lugar Box */}
                            <div className="bg-card border border-border overflow-visible rounded-none relative p-6 space-y-6 z-10 focus-within:z-20">
                              <div className="absolute top-0 left-0 w-1.5 h-full bg-[#CD7F32]" />
                              <div className="flex items-center gap-3">
                                <Trophy className="w-5 h-5 text-[#CD7F32]" />
                                <div>
                                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                                    Pronóstico Tercer Lugar
                                  </h3>
                                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                                    ¿Quién quedará en tercer lugar del torneo?
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-4">
                                {isJornada0Censored ? (
                                  <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900/40 border border-dashed border-border text-muted-foreground/60 rounded-none text-xs font-black tracking-widest uppercase select-none w-full h-11 justify-center">
                                    <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
                                    <span>Pronóstico Oculto</span>
                                  </div>
                                ) : (
                                  <SearchSelector
                                    placeholder="Buscar país..."
                                    type="teams"
                                    competition={activeLeague?.competition || 'WC'}
                                    value={
                                      thirdPlacePrediction?.championTeamId ? {
                                        id: thirdPlacePrediction.championTeamId,
                                        name: thirdPlacePrediction.championTeamName || '',
                                        flag: thirdPlacePrediction.championTeamFlag || ''
                                      } : null
                                    }
                                    disabled={(isJornada0Locked && !isSuperAdmin) || predictionsReadOnly || !canEditActive}
                                    onChange={(val) => {
                                      setThirdPlacePrediction(val ? {
                                        matchId: 'third_place',
                                        homeScore: null,
                                        awayScore: null,
                                        championTeamId: val.id,
                                        championTeamName: val.name,
                                        championTeamFlag: val.flag
                                      } : {
                                        matchId: 'third_place',
                                        homeScore: null,
                                        awayScore: null,
                                        championTeamId: null,
                                        championTeamName: null,
                                        championTeamFlag: null
                                      });
                                      setHasUnsavedChanges(true);
                                    }}
                                  />
                                )}
                              </div>

                              {isThirdFinished && (
                                <div className="mt-4 p-4 border rounded-none bg-primary/10 border-primary/20 space-y-2 text-left animate-in fade-in">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase text-muted-foreground/80 tracking-wider">Tercer Lugar Oficial:</span>
                                    {userMatchedThirdPlace ? (
                                      <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-lime/10 border-lime/20 text-lime">
                                        +3 PTS (ACERTADO)
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-red-500/5 border-red-500/15 text-red-400/80">
                                        0 PTS
                                      </span>
                                    )}
                                  </div>
                                  {thirdPlaceTeam ? (
                                    <div className="flex items-center gap-2">
                                      {thirdPlaceTeam.flag?.startsWith('http') ? (
                                        <img src={thirdPlaceTeam.flag} alt="" className="w-5 h-5 object-contain" referrerPolicy="no-referrer" />
                                      ) : (
                                        <span className="text-xl">{thirdPlaceTeam.flag}</span>
                                      )}
                                      <span className="text-xs font-black uppercase text-white">{thirdPlaceTeam.name}</span>
                                    </div>
                                  ) : (
                                    <span className="text-xs font-black text-muted-foreground uppercase">Por definir</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Goleador Box */}
                            <div className="bg-card border border-border overflow-visible rounded-none relative p-6 space-y-6 z-10 focus-within:z-20">
                              <div className="absolute top-0 left-0 w-1.5 h-full bg-lime" />
                              <div className="flex items-center gap-3">
                                <Users className="w-5 h-5 text-lime" />
                                <div>
                                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                                    Pronóstico Goleador
                                  </h3>
                                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                                    ¿Quién anotará más goles en el torneo?
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-4">
                                {isJornada0Censored ? (
                                  <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900/40 border border-dashed border-border text-muted-foreground/60 rounded-none text-xs font-black tracking-widest uppercase select-none w-full h-11 justify-center">
                                    <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
                                    <span>Pronóstico Oculto</span>
                                  </div>
                                ) : (
                                  <SearchSelector
                                    placeholder="Buscar jugador..."
                                    type="players"
                                    competition={activeLeague?.competition || 'WC'}
                                    value={
                                      scorerPrediction?.scorerPlayerName ? {
                                        name: scorerPrediction.scorerPlayerName,
                                        team: scorerPrediction.scorerTeamName || undefined,
                                        flag: scorerPrediction.scorerTeamFlag || undefined
                                      } : null
                                    }
                                    disabled={(isJornada0Locked && !isSuperAdmin) || predictionsReadOnly || !canEditActive}
                                    onChange={(val) => {
                                      setScorerPrediction(val ? {
                                        matchId: 'top_scorer',
                                        homeScore: null,
                                        awayScore: null,
                                        scorerPlayerName: val.name,
                                        scorerTeamName: val.team,
                                        scorerTeamFlag: val.flag
                                      } : {
                                        matchId: 'top_scorer',
                                        homeScore: null,
                                        awayScore: null,
                                        scorerPlayerName: null,
                                        scorerTeamName: null,
                                        scorerTeamFlag: null
                                      });
                                      setHasUnsavedChanges(true);
                                    }}
                                  />
                                )}
                              </div>

                              {isFinalFinished && (
                                <div className="mt-4 p-4 border rounded-none bg-lime/5 border-lime/20 space-y-2 text-left animate-in fade-in">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase text-muted-foreground/85 tracking-wider">Goleador(es) Oficial(es):</span>
                                    {userMatchedScorer ? (
                                      <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-lime/10 border-lime/20 text-lime">
                                        +5 PTS (ACERTADO)
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-red-500/5 border-red-500/15 text-red-400/80">
                                        0 PTS
                                      </span>
                                    )}
                                  </div>
                                  {topScorersList.length > 0 ? (
                                    <div className="space-y-2">
                                      {topScorersList.map((scorer, index) => (
                                        <div key={index} className="flex items-center justify-between border-b border-white/5 pb-1 last:border-0 last:pb-0">
                                          <div className="flex items-center gap-2">
                                            {isSimulationMode ? (
                                              <span className="text-sm">{scorer.team?.crest || ''}</span>
                                            ) : (
                                              scorer.team?.crest && <img src={scorer.team.crest} alt="" className="w-4 h-4 object-contain" referrerPolicy="no-referrer" />
                                            )}
                                            <span className="text-xs font-black uppercase text-white">{scorer.player?.name}</span>
                                            <span className="text-[10px] text-muted-foreground uppercase">({scorer.team?.name})</span>
                                          </div>
                                          <span className="text-xs font-black text-lime">{scorer.goals} goles</span>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-xs font-black text-muted-foreground uppercase">Por definir</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Mejor Jugador Box */}
                            {activeLeague?.competition !== 'CL' && (
                              <div className="bg-card border border-border overflow-visible rounded-none relative p-6 space-y-6 z-10 focus-within:z-20">
                                <div className="absolute top-0 left-0 w-1.5 h-full bg-purple-500" />
                                <div className="flex items-center gap-3">
                                  <Award className="w-5 h-5 text-purple-400" />
                                  <div>
                                    <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                                      Pronóstico Mejor Jugador
                                    </h3>
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                                      ¿Quién será el mejor jugador del Mundial?
                                    </p>
                                  </div>
                                </div>

                                <div className="space-y-4">
                                  {isJornada0Censored ? (
                                    <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900/40 border border-dashed border-border text-muted-foreground/60 rounded-none text-xs font-black tracking-widest uppercase select-none w-full h-11 justify-center">
                                      <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
                                      <span>Pronóstico Oculto</span>
                                    </div>
                                  ) : (
                                    <SearchSelector
                                      placeholder="Buscar jugador..."
                                      type="players"
                                      competition={activeLeague?.competition || 'WC'}
                                      value={
                                        bestPlayerPrediction?.scorerPlayerName ? {
                                          name: bestPlayerPrediction.scorerPlayerName,
                                          team: bestPlayerPrediction.scorerTeamName || undefined,
                                          flag: bestPlayerPrediction.scorerTeamFlag || undefined
                                        } : null
                                      }
                                      disabled={(isJornada0Locked && !isSuperAdmin) || predictionsReadOnly || !canEditActive}
                                      onChange={(val) => {
                                        setBestPlayerPrediction(val ? {
                                          matchId: 'best_player',
                                          homeScore: null,
                                          awayScore: null,
                                          scorerPlayerName: val.name,
                                          scorerTeamName: val.team,
                                          scorerTeamFlag: val.flag
                                        } : {
                                          matchId: 'best_player',
                                          homeScore: null,
                                          awayScore: null,
                                          scorerPlayerName: null,
                                          scorerTeamName: null,
                                          scorerTeamFlag: null
                                        });
                                        setHasUnsavedChanges(true);
                                      }}
                                    />
                                  )}
                                </div>

                                {activeLeagueBestPlayerName && (
                                  <div className="mt-4 p-4 border rounded-none bg-purple-500/5 border-purple-500/20 space-y-2 text-left animate-in fade-in">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-black uppercase text-muted-foreground/85 tracking-wider">Mejor Jugador Oficial:</span>
                                      {userMatchedBestPlayer ? (
                                        <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-lime/10 border-lime/20 text-lime">
                                          +5 PTS (ACERTADO)
                                        </span>
                                      ) : (
                                        <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-red-500/5 border-red-500/15 text-red-400/80">
                                          0 PTS
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {currentCompConfig?.actualBestPlayerFlag && (
                                        currentCompConfig.actualBestPlayerFlag.startsWith('http') ? (
                                          <img src={currentCompConfig.actualBestPlayerFlag} alt="" className="w-4 h-4 object-contain" referrerPolicy="no-referrer" />
                                        ) : (
                                          <span className="text-sm">{currentCompConfig.actualBestPlayerFlag}</span>
                                        )
                                      )}
                                      <span className="text-xs font-black uppercase text-white">{activeLeagueBestPlayerName}</span>
                                      {currentCompConfig?.actualBestPlayerTeam && (
                                        <span className="text-[10px] text-muted-foreground uppercase">({currentCompConfig.actualBestPlayerTeam})</span>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Mejor Portero Box */}
                            {activeLeague?.competition !== 'CL' && (
                              <div className="bg-card border border-border overflow-visible rounded-none relative p-6 space-y-6 z-10 focus-within:z-20">
                                <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-500" />
                                <div className="flex items-center gap-3">
                                  <Shield className="w-5 h-5 text-blue-400" />
                                  <div>
                                    <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                                      Pronóstico Mejor Portero
                                    </h3>
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                                      ¿Quién será el mejor portero del Mundial?
                                    </p>
                                  </div>
                                </div>

                                <div className="space-y-4">
                                  {isJornada0Censored ? (
                                    <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900/40 border border-dashed border-border text-muted-foreground/60 rounded-none text-xs font-black tracking-widest uppercase select-none w-full h-11 justify-center">
                                      <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
                                      <span>Pronóstico Oculto</span>
                                    </div>
                                  ) : (
                                    <SearchSelector
                                      placeholder="Buscar portero..."
                                      type="players"
                                      competition={activeLeague?.competition || 'WC'}
                                      value={
                                        bestGoalkeeperPrediction?.scorerPlayerName ? {
                                          name: bestGoalkeeperPrediction.scorerPlayerName,
                                          team: bestGoalkeeperPrediction.scorerTeamName || undefined,
                                          flag: bestGoalkeeperPrediction.scorerTeamFlag || undefined
                                        } : null
                                      }
                                      disabled={(isJornada0Locked && !isSuperAdmin) || predictionsReadOnly || !canEditActive}
                                      onChange={(val) => {
                                        setBestGoalkeeperPrediction(val ? {
                                          matchId: 'best_goalkeeper',
                                          homeScore: null,
                                          awayScore: null,
                                          scorerPlayerName: val.name,
                                          scorerTeamName: val.team,
                                          scorerTeamFlag: val.flag
                                        } : {
                                          matchId: 'best_goalkeeper',
                                          homeScore: null,
                                          awayScore: null,
                                          scorerPlayerName: null,
                                          scorerTeamName: null,
                                          scorerTeamFlag: null
                                        });
                                        setHasUnsavedChanges(true);
                                      }}
                                    />
                                  )}
                                </div>

                                {activeLeagueBestGoalkeeperName && (
                                  <div className="mt-4 p-4 border rounded-none bg-blue-500/5 border-blue-500/20 space-y-2 text-left animate-in fade-in">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-black uppercase text-muted-foreground/85 tracking-wider">Mejor Portero Oficial:</span>
                                      {userMatchedBestGoalkeeper ? (
                                        <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-lime/10 border-lime/20 text-lime">
                                          +5 PTS (ACERTADO)
                                        </span>
                                      ) : (
                                        <span className="text-[9px] font-black px-2 py-0.5 rounded-none border uppercase tracking-wider bg-red-500/5 border-red-500/15 text-red-400/80">
                                          0 PTS
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {currentCompConfig?.actualBestGoalkeeperFlag && (
                                        currentCompConfig.actualBestGoalkeeperFlag.startsWith('http') ? (
                                          <img src={currentCompConfig.actualBestGoalkeeperFlag} alt="" className="w-4 h-4 object-contain" referrerPolicy="no-referrer" />
                                        ) : (
                                          <span className="text-sm">{currentCompConfig.actualBestGoalkeeperFlag}</span>
                                        )
                                      )}
                                      <span className="text-xs font-black uppercase text-white">{activeLeagueBestGoalkeeperName}</span>
                                      {currentCompConfig?.actualBestGoalkeeperTeam && (
                                        <span className="text-[10px] text-muted-foreground uppercase">({currentCompConfig.actualBestGoalkeeperTeam})</span>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {activeLeague?.configType === 'B' && (() => {
                            const pData = participants.find(pi => pi.uid === activeParticipantId);
                            const otherPtsVal = localOtherExtraPoints;
                            return (
                              <div className="bg-card border-2 border-purple-500/30 p-6 space-y-4 relative overflow-hidden mt-6">
                                <div className="absolute top-0 left-0 w-1.5 h-full bg-purple-500" />
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                                      <span className="text-purple-400 font-black text-xs">B</span>
                                    </div>
                                    <div>
                                      <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                                        Otros Pts Extras
                                      </h3>
                                      <p className="text-[9px] font-bold text-purple-400 uppercase tracking-widest mt-0.5">
                                        Suma de puntos directos al Ranking
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3">
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase">
                                      {isApprovedAdmin ? 'Ingresar puntos:' : 'Puntos asignados:'}
                                    </span>
                                    {isApprovedAdmin ? (
                                      <input
                                        type="number"
                                        id="otherExtraPointsInput"
                                        value={otherPtsVal}
                                        min={0}
                                        onChange={(e) => {
                                          const rawVal = e.target.value;
                                          const numVal = parseInt(rawVal) || 0;
                                          if (numVal >= 0) {
                                            setLocalOtherExtraPoints(numVal);
                                            setHasUnsavedChanges(true);
                                          }
                                        }}
                                        className="bg-background border border-border text-foreground rounded-none h-10 w-24 px-3 font-mono text-center font-black focus:outline-none focus:ring-1 focus:ring-purple-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                      />
                                    ) : (
                                      <span className="font-mono text-base font-black text-purple-400 bg-purple-500/10 border border-purple-500/20 px-4 py-1 text-center min-w-[60px]">
                                        {otherPtsVal}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <p className="text-[9px] text-muted-foreground uppercase font-semibold">
                                  {isApprovedAdmin 
                                    ? "Este valor solo es editable por Administradores y se suma de manera inmediata al Ranking." 
                                    : "Este valor solo es editable por el Administrador y se suma directamente al Ranking de este participante."
                                  }
                                </p>
                              </div>
                            );
                          })()}

                          <div className="text-[10px] text-muted-foreground/80 leading-relaxed font-semibold uppercase tracking-wider bg-white/5 p-4 border border-white/5 mt-6">
                            ⚠️ NOTA: Estos pronósticos se cerrarán al inicio de los octavos de final y los puntos se acreditarán al final del último partido cuando se sepan los resultados.
                          </div>
                        </div>
                      );
                    })()}
                    
                    <div className="space-y-12">
                      {Array.from(new Set(currentMatches.filter(m => m.matchday === day).map(m => m.group)))
                        .sort((a: any, b: any) => {
                          if (a.length === 1 && b.length === 1) return a.localeCompare(b);
                          return 0;
                        })
                        .map((groupName: any) => (
                        <div key={groupName} className="space-y-4">
                          <div className="flex items-center gap-3">
                            <div className="h-4 w-1 bg-primary" />
                            <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground">
                              {getGroupNameLabel(groupName)}
                            </h4>
                          </div>
                          <div className="grid grid-cols-1 gap-4">
                            <AnimatePresence mode="popLayout">
                              {currentMatches.filter(m => m.matchday === day && m.group === groupName).map((match, idx) => {
                                const homeTeam = currentTeams.find(t => t.id === match.homeTeamId);
                                const awayTeam = currentTeams.find(t => t.id === match.awayTeamId);
                                
                                if (match.matchday < 4 && (!homeTeam || !awayTeam)) return null;

                                // Logic to hide teams in knockout stages until they are "known"
                                const isTBD = match.matchday >= 4 && (
                                  !isSimulationMode 
                                    ? ((!homeTeam && !(match as any).homeTeamName) || (!awayTeam && !(match as any).awayTeamName))
                                    : (() => {
                                        const simDateObj = new Date(simulatedDate);
                                        let predecessorMatches = [];
                                        if (match.matchday === 4) {
                                          predecessorMatches = currentMatches.filter(m => m.matchday && m.matchday <= 3);
                                        } else if (match.matchday && match.matchday > 4) {
                                          predecessorMatches = currentMatches.filter(m => m.matchday === match.matchday! - 1);
                                        }
                                        if (predecessorMatches.length === 0) return true;
                                        return !predecessorMatches.every(m => new Date(m.date) < simDateObj);
                                      })()
                                );

                                const displayHome = (isTBD || !homeTeam) ? { name: 'Por definir', flag: '🏳️' } : homeTeam;
                                const displayAway = (isTBD || !awayTeam) ? { name: 'Por definir', flag: '🏳️' } : awayTeam;

                                const prediction = predictions.find(p => p.matchId === match.id) || { matchId: match.id, homeScore: null, awayScore: null };

                                const isLocked = getIsMatchLocked(match);
                                const isMatchLive = !isSimulationMode && (
                                  ['LIVE', 'IN_PLAY', 'FIRST_HALF', 'SECOND_HALF', 'PAUSE', 'PAUSED'].includes(match.status || '') ||
                                  (new Date(match.date) < new Date() && !['FINISHED', 'FT', 'AWARDED'].includes(match.status || ''))
                                );

                                const shouldShowResult = isSimulationMode
                                  ? isLocked
                                  : (['FINISHED', 'FT', 'IN_PLAY', 'LIVE', 'FIRST_HALF', 'SECOND_HALF', 'PAUSE', 'PAUSED', 'AWARDED'].includes(match.status || '') || (apiMatches.length === 0 && new Date(match.date) < new Date()));

                                return (
                                  <motion.div
                                    key={match.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: idx * 0.02 }}
                                  >
                                    <div className="bg-card border border-border p-4 sm:p-6 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-6 group hover:border-primary/50 transition-colors relative overflow-hidden">
                                      <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-purple via-primary to-lime opacity-50" />
                                      
                                      <div className="absolute top-[6px] left-3">
                                        <div className="bg-white/5 text-white text-[8px] font-black px-2 py-0.5 uppercase tracking-widest border border-border">
                                          {new Date(match.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                      </div>
                                      
                                      <div className="absolute top-[6px] right-2 flex gap-2">
                                        {isSimulationMode ? (
                                          isLocked && (
                                            <div className="bg-primary/20 text-primary text-[8px] font-black px-2 py-0.5 uppercase tracking-widest">
                                              Finalizado
                                            </div>
                                          )
                                        ) : (
                                          isMatchLive ? (
                                            <div className="bg-red-600 text-white text-[8px] font-black px-2 py-0.5 uppercase tracking-widest animate-pulse">
                                              En Vivo
                                            </div>
                                          ) : ['FINISHED', 'FT'].includes(match.status || '') ? (
                                            <div className="bg-primary/20 text-primary text-[8px] font-black px-2 py-0.5 uppercase tracking-widest">
                                              Finalizado
                                            </div>
                                          ) : isLocked ? (
                                            <div className={cn(
                                              isSuperAdmin 
                                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" 
                                                : "bg-muted text-muted-foreground",
                                              "text-[8px] font-black px-2 py-0.5 uppercase tracking-widest"
                                            )}>
                                              {isSuperAdmin ? "Cerrado (Editar Admin)" : "Cerrado"}
                                            </div>
                                          ) : null
                                        )}
                                      </div>

                                      {/* Home Team */}
                                      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                                        {displayHome.flag?.startsWith('http') ? (
                                          <img src={displayHome.flag} alt="" className="w-5 h-5 sm:w-8 sm:h-8 object-contain shrink-0" referrerPolicy="no-referrer" />
                                        ) : (
                                          <span className={cn("text-xl sm:text-3xl transition-all shrink-0", isTBD && "opacity-20")}>{displayHome.flag}</span>
                                        )}
                                        <span className={cn("text-[11px] sm:text-lg font-black uppercase tracking-tight truncate", isTBD && "text-muted-foreground/50")}>{displayHome.name}</span>
                                      </div>

                                      {/* Score Inputs & Display of Prediction + Real Result */}
                                      <div className="flex flex-col items-center gap-2 shrink-0 min-w-[80px] sm:min-w-[120px]">
                                        {isCensoredForActive && !isLocked ? (
                                          <div className="flex items-center gap-1 sm:gap-1.5 px-2 py-1 h-8 sm:h-12 bg-zinc-900/40 border border-dashed border-border text-muted-foreground/60 rounded-none text-[10px] sm:text-xs font-semibold tracking-wider uppercase select-none w-full justify-center" title="Pronóstico oculto hasta el cierre de la jornada">
                                            <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
                                            <span>Oculto</span>
                                          </div>
                                        ) : (
                                          <div className="flex items-center gap-1 sm:gap-2">
                                            <Input
                                              type="number"
                                              disabled={(isLocked && !isSuperAdmin) || !canEditActive || predictionsReadOnly}
                                              className="w-8 h-8 sm:w-12 sm:h-12 bg-background border-border text-center text-[16px] sm:text-xl font-black focus-visible:ring-primary focus-visible:border-primary p-0 disabled:opacity-75 disabled:text-foreground/90 disabled:bg-white/5"
                                              value={prediction.homeScore ?? ''}
                                              onChange={(e) => handleScoreChange(match.id, 'home', e.target.value)}
                                              placeholder="-"
                                            />
                                            <span className="text-muted-foreground font-bold text-[10px] sm:text-xs">X</span>
                                            <Input
                                              type="number"
                                              disabled={(isLocked && !isSuperAdmin) || !canEditActive || predictionsReadOnly}
                                              className="w-8 h-8 sm:w-12 sm:h-12 bg-background border-border text-center text-[16px] sm:text-xl font-black focus-visible:ring-primary focus-visible:border-primary p-0 disabled:opacity-75 disabled:text-foreground/90 disabled:bg-white/5"
                                              value={prediction.awayScore ?? ''}
                                              onChange={(e) => handleScoreChange(match.id, 'away', e.target.value)}
                                              placeholder="-"
                                            />
                                          </div>
                                        )}

                                        {shouldShowResult && (
                                          <div className="flex flex-col items-center gap-1">
                                            {/* Actual/Simulated Match Score */}
                                            <div className="flex flex-col items-center gap-0.5">
                                              <div className="bg-primary/10 border border-primary/25 rounded px-2 py-0.5 flex items-center gap-1 text-[10px] font-bold text-primary">
                                                <span className="text-[8px] font-black uppercase tracking-wider text-muted-foreground/80 mr-1">{match.isFinalScore ? "R:" : "MT:"}</span>
                                                {match.actualHomeScore !== null && match.actualAwayScore !== null ? (
                                                  <>
                                                    <span className="font-black text-foreground">
                                                      {match.actualHomeScore}
                                                    </span>
                                                    <span className="text-muted-foreground font-normal">-</span>
                                                    <span className="font-black text-foreground">
                                                      {match.actualAwayScore}
                                                    </span>
                                                  </>
                                                ) : (
                                                  <span className="text-muted-foreground uppercase tracking-wider text-[8px] font-black">Pendiente</span>
                                                )}
                                              </div>
                                              {match.halfTimeHomeScore !== null && match.halfTimeAwayScore !== null && match.halfTimeHomeScore !== undefined && match.halfTimeAwayScore !== undefined && (
                                                <span className="text-[8px] font-bold text-muted-foreground/80 uppercase tracking-wider">
                                                  {""}
                                                </span>
                                              )}
                                            </div>

                                            {/* Points Gained on this specific Match */}
                                            {match.actualHomeScore !== null && match.actualAwayScore !== null && prediction.homeScore !== null && prediction.homeScore !== undefined && prediction.awayScore !== null && prediction.awayScore !== undefined && (
                                              (() => {
                                                const actHome = match.actualHomeScore;
                                                const actAway = match.actualAwayScore;
                                                const predHome = prediction.homeScore;
                                                const predAway = prediction.awayScore;
                                                const isExact = (predHome === actHome) && (predAway === actAway);
                                                const isWinner = (Math.sign(predHome - predAway) === Math.sign(actHome - actAway));

                                                let ptsLabel = "";
                                                let ptsClass = "";

                                                if (isExact) {
                                                  ptsLabel = "+3 PTS (EXACTO)";
                                                  ptsClass = "bg-lime/10 border-lime/25 text-lime";
                                                } else if (isWinner) {
                                                  ptsLabel = "+1 PT (GANADOR)";
                                                  ptsClass = "bg-sky-400/10 border-sky-400/25 text-sky-400";
                                                } else {
                                                  ptsLabel = "0 PTS";
                                                  ptsClass = "bg-red-500/5 border-red-500/15 text-red-400/80";
                                                }

                                                return (
                                                  <span className={cn("text-[8px] sm:text-[9px] font-black px-1.5 py-0.5 rounded border uppercase tracking-wider whitespace-nowrap", ptsClass)}>
                                                    {ptsLabel}
                                                  </span>
                                                );
                                              })()
                                            )}
                                          </div>
                                        )}
                                      </div>

                                      {/* Away Team */}
                                      <div className="flex items-center justify-end gap-2 sm:gap-4 text-right min-w-0">
                                        <span className={cn("text-[11px] sm:text-lg font-black uppercase tracking-tight truncate", isTBD && "text-muted-foreground/50")}>{displayAway.name}</span>
                                        {displayAway.flag?.startsWith('http') ? (
                                          <img src={displayAway.flag} alt="" className="w-5 h-5 sm:w-8 sm:h-8 object-contain shrink-0" referrerPolicy="no-referrer" />
                                        ) : (
                                          <span className={cn("text-xl sm:text-3xl transition-all shrink-0", isTBD && "opacity-20")}>{displayAway.flag}</span>
                                        )}
                                      </div>
                                    </div>
                                  </motion.div>
                                );
                              })}
                            </AnimatePresence>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {(user || (activeParticipantId && unlockedParticipants[activeParticipantId])) && !predictionsReadOnly && (
                <div className="pt-6 flex justify-end">
                  <Button 
                    onClick={handleSavePredictions}
                    disabled={!hasUnsavedChanges || isSyncing || isPredictionsLoading}
                    className="bg-sky-600 hover:bg-sky-700 text-white uppercase text-[10px] font-black tracking-widest px-4 h-9 w-fit shadow-[0_0_20px_rgba(2,132,199,0.2)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    {isSyncing ? 'Guardando...' : (isPredictionsLoading ? 'Cargando...' : 'Guardar')}
                  </Button>
                </div>
              )}
            </div>

            {/* Right Column: Standings */}
            {!user && (
              <div className="space-y-8 bg-sky-950/20 border border-sky-500/10 p-6 rounded-xl">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                  <h2 className="text-[12px] font-bold text-sky-400 uppercase tracking-[0.3em]">
                    {user ? 'Tu Tabla Proyectada' : 'Tabla Proyectada'}
                  </h2>
                </div>
                <p className="text-[9px] text-muted-foreground uppercase leading-tight font-bold">
                  {user 
                    ? '* Esta tabla se calcula automáticamente según tus marcadores.' 
                    : '* Esta tabla se calcula automáticamente según los marcadores de este participante.'}
                </p>
              </div>

              <div className="space-y-12">
                {allGroupStandings.map(({ group, standings }) => (
                  <div key={group} className="space-y-4">
                    <span className="text-[10px] font-black text-sky-400/70 uppercase tracking-widest border-l-2 border-sky-500/50 pl-3 block">
                      Posiciones {getGroupNameLabel(group)}
                    </span>
                    <div className="border-t border-sky-500/10">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-b border-sky-500/10 hover:bg-transparent">
                            <TableHead className="w-[40px] text-[10px] font-black text-muted-foreground uppercase tracking-widest">#</TableHead>
                            <TableHead className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Equipo</TableHead>
                            <TableHead className="text-right text-[10px] font-black text-muted-foreground uppercase tracking-widest">Pts</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          <AnimatePresence mode="popLayout">
                            {standings.map((standing, idx) => {
                              const team = currentTeams.find(t => t.id === standing.teamId);
                              if (!team) return null;
                              return (
                                <motion.tr
                                  key={team.id}
                                  layout
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  className="border-b border-sky-500/5 hover:bg-sky-400/5 transition-colors"
                                >
                                  <TableCell className="py-3 text-[13px] font-black text-sky-400">
                                    {(idx + 1).toString().padStart(2, '0')}
                                  </TableCell>
                                  <TableCell className="py-3">
                                    <div className="flex items-center gap-3">
                                      {team.flag.startsWith('http') ? (
                                        <img src={team.flag} alt="" className="w-6 h-6 object-contain" referrerPolicy="no-referrer" />
                                      ) : (
                                        <span className="text-lg">{team.flag}</span>
                                      )}
                                      <span className="font-bold text-[13px] uppercase tracking-tight">{team.name}</span>
                                    </div>
                                  </TableCell>
                                  <TableCell className="py-3 text-right font-black text-[13px] text-sky-400">
                                    {standing.points}
                                  </TableCell>
                                </motion.tr>
                              );
                            })}
                          </AnimatePresence>
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      ) : activeTab === 'leaderboard' ? (
          <div className="space-y-12">
            <div className="max-w-4xl mx-auto bg-card border border-border">
              <div className="p-4 sm:p-8 border-b border-border bg-primary/5 flex flex-row justify-between items-center gap-4">
                {isApprovedAdmin && (
                  <div className="flex items-center gap-2">
                    {!isAddingParticipant ? (
                      <Button 
                        size="sm" 
                        onClick={() => setIsAddingParticipant(true)} 
                        className="text-[9px] font-black uppercase tracking-widest h-8"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" /> Registrar Participante
                      </Button>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                        <div className="flex flex-col gap-1 w-full sm:w-auto">
                          <Input
                            placeholder="NUEVO PARTICIPANTE"
                            value={newParticipantName}
                            onChange={(e) => {
                              if (e.target.value.length <= 8) {
                                setNewParticipantName(e.target.value.toUpperCase());
                              }
                            }}
                            maxLength={8}
                            className="h-8 w-44 sm:w-60 text-[16px] md:text-[10px] font-black tracking-wider uppercase rounded-none border-border bg-background"
                          />
                          <span className="text-[7px] font-mono text-muted-foreground font-bold text-right sm:text-left pr-1">
                            {newParticipantName.length}/8 CARACTERES
                          </span>
                        </div>
                        <div className="flex gap-1.5 mt-1 sm:mt-0">
                          <Button onClick={handleAddParticipant} size="sm" className="h-8 text-[9px] font-black uppercase px-4 rounded-none">
                            Agregar
                          </Button>
                          <Button variant="outline" onClick={() => setIsAddingParticipant(false)} size="sm" className="h-8 text-[9px] font-black uppercase px-3 rounded-none">
                            Cancelar
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {(!isApprovedAdmin && latestOrLiveMatches.length > 0) ? (
                  <div className="flex flex-wrap gap-2 sm:gap-3 items-center">
                    {latestOrLiveMatches.map((match) => {
                      const homeTeam = currentTeams.find(t => t.id === match.homeTeamId);
                      const awayTeam = currentTeams.find(t => t.id === match.awayTeamId);
                      const isLive = ['LIVE', 'IN_PLAY', 'FIRST_HALF', 'SECOND_HALF', 'PAUSE', 'PAUSED'].includes(match.status || '') || 
                        (!isSimulationMode && new Date(match.date) < new Date() && !['FINISHED', 'FT', 'AWARDED'].includes(match.status || ''));
                      
                      return (
                        <button
                          key={match.id}
                          onClick={() => {
                            setMatchModalSearch('');
                            setSelectedMatchDetails(match);
                          }}
                          className="flex items-center gap-2 sm:gap-3 bg-zinc-950/80 border animate-border-pulse-blue px-3 py-1.5 sm:px-4 sm:py-2 transition-all text-left cursor-pointer group shadow-lg rounded-none hover:shadow-[#009deb]/20"
                          title={`Ver todos los datos de ${homeTeam?.name || ''} vs ${awayTeam?.name || ''}`}
                        >
                          {homeTeam?.flag?.startsWith('http') ? (
                            <img src={homeTeam.flag} className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
                          ) : (
                            <span className="text-base sm:text-xl shrink-0">{homeTeam?.flag || "🏳️"}</span>
                          )}

                          <div className="text-[10px] sm:text-[12px] bg-white/5 border border-border/80 px-2 py-0.5 font-black flex items-center gap-1 leading-none rounded-sm font-mono text-zinc-100">
                            {isLive && (
                              <span className="w-1.5 h-1.5 bg-lime rounded-full animate-pulse mr-0.5" />
                            )}
                            <span>
                              {match.actualHomeScore !== null && match.actualHomeScore !== undefined
                                ? `${match.actualHomeScore} - ${match.actualAwayScore}`
                                : isLive
                                  ? `${match.actualHomeScore ?? 0} - ${match.actualAwayScore ?? 0}`
                                  : "VS"
                              }
                            </span>
                          </div>

                          {awayTeam?.flag?.startsWith('http') ? (
                            <img src={awayTeam.flag} className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
                          ) : (
                            <span className="text-base sm:text-xl shrink-0">{awayTeam?.flag || "🏳️"}</span>
                          )}

                          {isLive ? (
                            <span className="text-[7.5px] sm:text-[8.5px] bg-red-600/25 text-red-500 px-1.5 py-0.5 font-black uppercase tracking-widest hidden sm:inline-block border border-red-500/35 ml-1 rounded-[2px] animate-pulse font-bold">
                              VIVO
                            </span>
                          ) : (
                            <span className="text-[7.5px] sm:text-[8.5px] bg-lime/15 text-lime px-1.5 py-0.5 font-black uppercase tracking-widest hidden sm:inline-block border border-lime/30 ml-1 rounded-[2px]">
                              DATOS
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (!isApprovedAdmin && <div />)}
                <div className="flex items-center gap-4 sm:gap-6 ml-auto">
                  {isCalculatingLeaderboard && (
                    <div className="flex items-center justify-center bg-lime/10 border border-lime/25 text-lime p-2 animate-pulse rounded-sm" title="Calculando en tiempo real...">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  )}
                  <div className="text-center shrink-0">
                    <p className="text-[14px] sm:text-[18px] font-black text-lime">{leaderboard.length}</p>
                    <p className="text-[7px] sm:text-[8px] text-muted-foreground uppercase font-bold tracking-tight">Participantes</p>
                  </div>
                </div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-b border-border">
                    <TableHead className="w-[14px] sm:w-[18px] p-0 text-center"></TableHead>
                    <TableHead className="w-[30px] sm:w-[45px] text-center text-[12px] font-black uppercase py-4 sm:py-6 px-0.5 sm:px-2">POS</TableHead>
                    <TableHead className="text-[12px] font-black uppercase py-4 sm:py-6 px-1.5 sm:px-4">Participante</TableHead>
                    <TableHead className="hidden sm:table-cell text-center text-[12px] font-black uppercase py-6">Progreso</TableHead>
                    <TableHead className="hidden md:table-cell text-right text-[12px] font-black uppercase py-6 px-4">PTS Exactos</TableHead>
                    <TableHead className="hidden md:table-cell text-right text-[12px] font-black uppercase py-6 px-4">PTS Ganador</TableHead>
                    <TableHead className="hidden md:table-cell text-right text-[12px] font-black uppercase py-6 px-4">PTS Extras</TableHead>
                    <TableHead className="text-right text-[12px] font-black uppercase py-4 sm:py-6 px-1.5 sm:px-4">Total</TableHead>
                    <TableHead className="text-right text-[12px] font-black uppercase py-4 sm:py-6 pr-3 sm:pr-8 pl-1.5 sm:pl-4">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaderboard.length > 0 ? (
                    leaderboard.map((entry, index) => (
                      <motion.tr 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        key={entry.uid}
                        className="group hover:bg-white/5 border-b border-white/5 transition-colors"
                      >
                        <TableCell className="py-4 sm:py-6 text-center p-0 w-[14px] sm:w-[18px]">
                          {entry.trend === 'up' ? (
                            <span className="text-emerald-500 font-extrabold text-[12px] sm:text-[14px]" title="Subió posiciones">▲</span>
                          ) : entry.trend === 'down' ? (
                            <span className="text-rose-500 font-extrabold text-[12px] sm:text-[14px]" title="Bajó posiciones">▼</span>
                          ) : null}
                        </TableCell>
                        <TableCell className="py-4 sm:py-6 text-center w-[30px] sm:w-[45px] px-0.5 sm:px-2">
                          <span className={cn(
                            "text-[14px] font-black",
                            index === 0 ? "text-lime" : index === 1 ? "text-gray-300" : index === 2 ? "text-amber-600" : ""
                          )}>
                            {(index + 1).toString().padStart(2, '0')}
                          </span>
                        </TableCell>
                        <TableCell 
                          className="py-4 sm:py-6 px-1.5 sm:px-4 cursor-pointer hover:text-primary transition-colors group/cell"
                          title={
                            isApprovedAdmin || unlockedParticipants[entry.uid]
                              ? `Ver/Editar perfil de ${entry.displayName || 'Anónimo'}`
                              : `Ver predicciones de ${entry.displayName || 'Anónimo'}`
                          }
                          onClick={() => {
                            setActiveParticipantId(entry.uid);
                            setPredictionsEditMode(true);
                            if (isApprovedAdmin || unlockedParticipants[entry.uid]) {
                              setPredictionsReadOnly(false);
                              setEditingNameValue(entry.displayName || '');
                              setIsEditingName(false);
                            } else {
                              setPredictionsReadOnly(true);
                            }
                          }}
                        >
                          <div className="flex items-center gap-2 sm:gap-4">
                            <img 
                              src={entry.photoURL || getAvatarForUser(entry.displayName || 'Anónimo')} 
                              className="w-8 h-8 sm:w-11 sm:h-11 rounded-full border-2 border-border bg-zinc-800 transition-all group-hover/cell:border-primary group-hover/cell:scale-105 shadow-sm" 
                              referrerPolicy="no-referrer" 
                            />
                            <div className="flex flex-col min-w-0">
                              <span className="text-[14px] font-black uppercase truncate max-w-[90px] xs:max-w-[140px] sm:max-w-[200px] transition-all group-hover/cell:text-primary">
                                {entry.displayName || 'Anónimo'}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell py-6 text-center">
                          {(() => {
                            const stat = predictionsStats[entry.uid];
                            if (!stat) {
                              return (
                                <span className="text-[11px] font-black uppercase text-muted-foreground animate-pulse">
                                  Cargando...
                                </span>
                              );
                            }
                            const { filled, total } = stat;
                            const percentage = total > 0 ? Math.round((filled / total) * 100) : 0;
                            const isCompleted = filled === total && total > 0;
                            return (
                              <div className="flex flex-col items-center gap-1.5 min-w-[85px] mx-auto">
                                <div className="flex items-center justify-center gap-1">
                                  <span className={cn(
                                    "text-[13px] font-black tracking-tight",
                                    isCompleted ? "text-lime" : filled > 0 ? "text-[#FFD700]" : "text-muted-foreground"
                                  )}>
                                    {percentage}%
                                  </span>
                                  <span className="text-[11px] text-muted-foreground font-bold">
                                    ({filled}/{total})
                                  </span>
                                </div>
                                <div className="w-16 h-1 bg-white/5 border border-white/10 rounded-none overflow-hidden">
                                  <div 
                                    className={cn(
                                      "h-full transition-all duration-500",
                                      isCompleted ? "bg-lime" : "bg-primary"
                                    )}
                                    style={{ width: `${percentage}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="hidden md:table-cell py-4 sm:py-6 text-right px-4">
                          {isCalculatingLeaderboard || participantsPredictions[entry.uid] === undefined ? (
                            <div className="flex justify-end items-center pr-2">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground/60" />
                            </div>
                          ) : (
                            <span className="text-[14px] font-black text-white/95">
                              {(entry.correctResults || 0) * 3} <span className="text-[11px] text-muted-foreground font-medium ml-1">PTS</span>
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden md:table-cell py-4 sm:py-6 text-right px-4">
                          {isCalculatingLeaderboard || participantsPredictions[entry.uid] === undefined ? (
                            <div className="flex justify-end items-center pr-2">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground/60" />
                            </div>
                          ) : (
                            <span className="text-[14px] font-black text-white/95">
                              {(entry.correctWinners || 0) * 1} <span className="text-[11px] text-muted-foreground font-medium ml-1">PTS</span>
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden md:table-cell py-4 sm:py-6 text-right px-4">
                          {isCalculatingLeaderboard || participantsPredictions[entry.uid] === undefined ? (
                            <div className="flex justify-end items-center pr-2">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground/60" />
                            </div>
                          ) : (
                            <span className="text-[14px] font-black text-white/95">
                              {entry.extraPoints || 0} <span className="text-[11px] text-muted-foreground font-medium ml-1">PTS</span>
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-4 sm:py-6 text-right px-1.5 sm:px-4">
                          {isCalculatingLeaderboard || participantsPredictions[entry.uid] === undefined ? (
                            <span className="text-[13px] sm:text-[14px] font-black text-lime/70 animate-pulse inline-flex items-center gap-1.5 justify-end w-full">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-lime/50 shrink-0" />
                              <span className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground">CALCULANDO</span>
                            </span>
                          ) : (
                            <span className="text-[15px] sm:text-[18px] font-black text-lime inline-flex items-center gap-1.5 justify-end w-full">
                              {entry.totalPoints || 0} <span className="text-[10px] sm:text-[12px] text-muted-foreground ml-0.5 sm:ml-1 font-medium">PTS</span>
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-4 sm:py-6 text-right pr-3 sm:pr-8 pl-1.5 sm:pl-4">
                          <div className="flex items-center justify-end gap-1.5 sm:gap-2">
                            {isApprovedAdmin ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleCopyAccessCode(entry)}
                                  className="h-7 w-7 sm:h-8 sm:w-8 p-0 border-lime/30 hover:bg-lime/10 text-lime hover:text-white rounded-none shrink-0"
                                  title="Compartir Información de Acceso del Participante"
                                >
                                  <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setActiveParticipantId(entry.uid);
                                    setPredictionsEditMode(true);
                                    setPredictionsReadOnly(false);
                                    setEditingNameValue(entry.displayName || '');
                                    setIsEditingName(false);
                                  }}
                                  className="h-7 w-7 sm:h-8 sm:w-8 p-0 border-primary/40 hover:bg-primary/10 text-primary hover:text-primary-foreground rounded-none shrink-0"
                                  title="Editar Predicciones y Datos"
                                >
                                  <Edit className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </Button>
                              </>
                            ) : (
                              <div className="flex items-center gap-1.5 sm:gap-2 justify-end">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setActiveParticipantId(entry.uid);
                                    setPredictionsEditMode(true);
                                    setPredictionsReadOnly(true);
                                  }}
                                  className="h-7 w-7 sm:h-8 sm:w-8 p-0 border-border hover:bg-white/5 text-muted-foreground hover:text-foreground rounded-none shrink-0"
                                  title="Ver Predicciones"
                                >
                                  <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setPinModalTargetId(entry.uid);
                                    setPinInput('');
                                    setIsPinModalOpen(true);
                                  }}
                                  className="h-7 w-7 sm:h-8 sm:w-8 p-0 border-primary/40 hover:bg-primary/10 text-primary hover:text-primary-foreground rounded-none shrink-0"
                                  title="Editar con Código de 5 Dígitos"
                                >
                                  <Edit className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </TableCell>
                      </motion.tr>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="py-20 text-center">
                        <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                          Aún no hay participantes en esta quiniela.
                        </p>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Reglas de puntuación */}
            <div className="max-w-4xl mx-auto bg-card border border-border p-6 sm:p-8">
              <div className="flex items-center gap-2.5 mb-6 border-b border-border pb-4">
                <div className="w-2 h-4 bg-lime" />
                <h3 className="text-[12px] font-black uppercase tracking-wider text-white">
                  Reglas de Puntuación
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="border border-border/40 p-4 bg-white/[0.01]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-lime">
                      Resultado Exacto
                    </span>
                    <span className="text-[12px] font-black uppercase tracking-wide text-lime bg-lime/10 px-2 py-0.5 border border-lime/20">
                      3 Puntos
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed uppercase font-medium">
                    Se otorgan si tu predicción coincide exactamente con el marcador final del partido. Ej. Predicción: 2-1 | Resultado: 2-1.
                  </p>
                </div>
                
                <div className="border border-border/40 p-4 bg-white/[0.01]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-sky-400">
                      Ganador o Empate
                    </span>
                    <span className="text-[12px] font-black uppercase tracking-wide text-sky-450 bg-sky-500/10 px-2 py-0.5 border border-sky-500/20 text-sky-400">
                      1 Punto
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed uppercase font-medium">
                    Se otorgan si aciertas quién gana (o empate), pero no el marcador exacto de goles. Ej. Predicción: 3-1 | Resultado: 2-0.
                  </p>
                </div>

                <div className="border border-border/40 p-4 bg-white/[0.01] md:col-span-2">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                      Pronosticos Extras
                    </span>
                    <span className="text-[12px] font-black uppercase tracking-wide text-amber-550 bg-amber-500/10 px-2 py-0.5 border border-amber-550/20 text-amber-400">
                      3 y 5 Puntos
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed uppercase font-medium">
                    Se otorgan 5 puntos por Campeón, Goleador, Mejor Jugador y Mejor Portero. Se otorgan 3 puntos por Subcampeón (2do lugar) y Tercer Lugar (3er lugar). Estos puntos se acreditan y se calculan automáticamente al término del torneo, y deberán agregarse justo antes de iniciar los octavos de final.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-2 border-t border-border/30 pt-4 text-muted-foreground">
                <span className="text-[9px] font-mono font-bold tracking-wider uppercase">
                  * El cálculo se realiza automáticamente en tiempo real a medida que se ingresan los resultados oficiales.
                </span>
              </div>
            </div>

            {/* Configuración de Cierre de esta Quiniela */}
            <div className="max-w-4xl mx-auto bg-card border border-border p-6 sm:p-8 mt-6">
              <div className="flex items-center gap-2.5 mb-6 border-b border-border pb-4">
                <div className="w-2 h-4 bg-sky-500" />
                <h3 className="text-[12px] font-black uppercase tracking-wider text-white">
                  Plazos de Cierre y Bloqueo de Predicciones
                </h3>
              </div>
              
              <div className="border border-border/40 p-5 bg-white/[0.01]">
                {activeLeague?.configType === 'C' ? (
                  <div>
                    <div className="font-black text-[11px] text-sky-450 uppercase tracking-wider mb-2 flex items-center gap-2 text-sky-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                      Bloqueo Individual por Partido Exacto
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed uppercase font-medium">
                      Las predicciones cierran de forma independiente para cada partido de manera exacta. Cada partido se bloquea justo en su minuto de inicio (kick-off). El cierre de una jornada o de otros partidos no afecta los partidos restantes; puedes pronosticar cada partido hasta su silbatazo inicial.
                    </p>
                  </div>
                ) : activeLeague?.configType === 'B' ? (
                  <div>
                    <div className="font-black text-[11px] text-purple-450 uppercase tracking-wider mb-2 flex items-center gap-2 text-purple-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                      Bloqueo de Jornadas de Fase de Grupos
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed uppercase font-medium">
                      Las primeras 3 jornadas (Fase de Grupos entera) se cierran por completo al iniciar el primer partido de la Primera Jornada (J1). Una vez iniciado el primer encuentro del torneo, no podrás modificar ninguna predicción de la fase de grupos. A partir de Dieciseisavos de Final, el bloqueo vuelve a ser por cada jornada individualmente al inicio de su primer partido.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="font-black text-[11px] text-zinc-450 uppercase tracking-wider mb-2 flex items-center gap-2 text-zinc-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                      Bloqueo Individual de Jornada Completa (Opción Estándar)
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed uppercase font-medium">
                      Cada jornada o fase (por ejemplo, Jornada 1, Jornada 2, Octavos de Final, etc.) se bloquea por completo de forma individual al iniciar el primer partido de dicha jornada. Esto te permite ajustar tus pronósticos para las jornadas futuras hasta el último segundo antes de que empiece el primer partido de la jornada correspondiente.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : activeTab === 'noticias' ? (
      <div className="space-y-12 max-w-5xl mx-auto w-full pt-4">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-12">
          {/* Content from the original 'resultados' sub-tab: Matches and Scorers */}
          <div className="space-y-8">
            <div className="space-y-8">
              <div className="flex items-center justify-between border-b border-border pt-[13px] pl-0 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  <span className="text-[9px]! font-black uppercase tracking-tight leading-none block">{isSimulationMode ? `Resultados Simulados` : 'Últimos Resultados'}</span>
                  {isSuperAdmin && (
                    isSimulationMode ? (
                      <span className="px-2 py-0.5 bg-yellow-500/10 border border-yellow-500/30 text-yellow-500 text-[8px] font-black tracking-widest uppercase rounded-none">
                        Simulado
                      </span>
                    ) : apiMatches.length > 0 ? (
                      <span className="px-2 py-0.5 bg-lime/10 border border-lime/30 text-lime text-[8px] font-black tracking-widest uppercase rounded-none">
                        API Real-Time
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-sky-550/10 border border-sky-500/30 text-sky-400 text-[8px] font-black tracking-widest uppercase rounded-none">
                        {formatDbLastUpdated(dbLastUpdated)}
                      </span>
                    )
                  )}
                </div>
                {isSuperAdmin && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => activeLeague?.competition && syncCompetitionData(activeLeague.competition, true, true)} 
                    disabled={isSyncing || !activeLeague?.competition}
                    className="text-[9px] font-black uppercase tracking-widest border-border h-8 px-4"
                  >
                    {isSyncing ? 'Sincronizando...' : 'Sincronizar Datos'}
                  </Button>
                )}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(() => {
                  const displayResults = currentMatches.filter(m => {
                    const isFinished = isSimulationMode 
                      ? new Date(m.date) < new Date(simulatedDate)
                      : (['FINISHED', 'FT', 'IN_PLAY', 'LIVE', 'FIRST_HALF', 'SECOND_HALF', 'PAUSE', 'PAUSED', 'AWARDED'].includes(m.status || '') || new Date(m.date) < new Date());
                    return isFinished;
                  });
                  
                  if (displayResults.length > 0) {
                    return displayResults
                      .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                      .slice(0, 8)
                      .map(match => {
                        const homeTeam = currentTeams.find(t => t.id === match.homeTeamId);
                        const awayTeam = currentTeams.find(t => t.id === match.awayTeamId);
                        const isMatchLive = !isSimulationMode && (
                          ['LIVE', 'IN_PLAY', 'FIRST_HALF', 'SECOND_HALF', 'PAUSE', 'PAUSED'].includes(match.status || '') ||
                          (new Date(match.date) < new Date() && !['FINISHED', 'FT', 'AWARDED'].includes(match.status || ''))
                        );
                        return (
                          <div key={match.id} className="bg-card border border-border p-5 flex flex-col gap-4 hover:border-primary/40 transition-colors">
                            <div className="flex justify-between items-center text-[9px] font-black text-white uppercase tracking-widest">
                              <span>{new Date(match.date).toLocaleDateString()}</span>
                              <span className={isMatchLive ? "text-lime animate-pulse font-black" : "text-muted-foreground"}>
                                {isSimulationMode ? "FINALIZADO (SIM)" : (isMatchLive ? "EN VIVO" : (['FINISHED', 'FT', 'AWARDED'].includes(match.status || '') ? "FINALIZADO" : match.status || 'FINALIZADO'))}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex items-center gap-3 flex-1 overflow-hidden">
                                {homeTeam?.flag?.startsWith('http') ? (
                                  <img src={homeTeam.flag} className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-xl shrink-0">{homeTeam?.flag || "🏳️"}</span>
                                )}
                                <span className="text-[11px] font-black uppercase truncate">{isSimulationMode ? (homeTeam?.name || "TBD") : ((match as any).homeTeamName || homeTeam?.name || "TBD")}</span>
                              </div>
                              <div className="flex flex-col items-center gap-1">
                                <div className="bg-white/5 px-3 py-1 border border-border min-w-[60px] text-center">
                                  <span className="text-[14px] font-black tracking-tight">{match.actualHomeScore ?? '-'} : {match.actualAwayScore ?? '-'}</span>
                                </div>
                                {match.halfTimeHomeScore !== null && match.halfTimeAwayScore !== null && match.halfTimeHomeScore !== undefined && match.halfTimeAwayScore !== undefined && (
                                  <span className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest leading-none">
                                    {!match.isFinalScore ? "Medio Tiempo" : ""}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 flex-1 justify-end text-right overflow-hidden">
                                <span className="text-[11px] font-black uppercase truncate">{isSimulationMode ? (awayTeam?.name || "TBD") : ((match as any).awayTeamName || awayTeam?.name || "TBD")}</span>
                                {awayTeam?.flag?.startsWith('http') ? (
                                  <img src={awayTeam.flag} className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-xl shrink-0">{awayTeam?.flag || "🏳️"}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      });
                  }
                  return (
                    <div className="col-span-full py-12 text-center bg-white/5 border border-dashed border-border">
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest italic">Aún no hay resultados para mostrar</p>
                    </div>
                  );
                })()}
              </div>
            </div>
              
            <div className="pt-8 space-y-8">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  <span className="text-[9px]! font-black uppercase tracking-tight leading-none block">Próximos Encuentros</span>
                  {isSuperAdmin && (
                    isSimulationMode ? (
                      <span className="px-2 py-0.5 bg-yellow-500/10 border border-yellow-500/30 text-yellow-500 text-[8px] font-black tracking-widest uppercase rounded-none">
                        Simulado
                      </span>
                    ) : apiMatches.length > 0 ? (
                      <span className="px-2 py-0.5 bg-lime/10 border border-lime/30 text-lime text-[8px] font-black tracking-widest uppercase rounded-none">
                        API Real-Time
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-sky-550/10 border border-sky-500/30 text-sky-400 text-[8px] font-black tracking-widest uppercase rounded-none">
                        {formatDbLastUpdated(dbLastUpdated)}
                      </span>
                    )
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(() => {
                    const displayUpcoming = currentMatches.filter(m => {
                      const isUpcoming = isSimulationMode
                        ? new Date(m.date) >= new Date(simulatedDate)
                        : (['SCHEDULED', 'TIMED'].includes(m.status || '') && new Date(m.date) >= new Date());
                      return isUpcoming;
                    });
                    
                    if (displayUpcoming.length > 0) {
                      return displayUpcoming
                        .sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                        .slice(0, 6)
                        .map(match => {
                          const homeTeam = currentTeams.find(t => t.id === match.homeTeamId);
                          const awayTeam = currentTeams.find(t => t.id === match.awayTeamId);
                          return (
                            <div key={match.id} className="bg-card border border-border p-5 flex items-center justify-between gap-4">
                              <div className="flex items-center gap-3 flex-1 overflow-hidden">
                                {homeTeam?.flag?.startsWith('http') ? (
                                  <img src={homeTeam.flag} className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-xl shrink-0">{homeTeam?.flag || "🏳️"}</span>
                                )}
                                <span className="text-[10px] font-black uppercase truncate">{isSimulationMode ? (homeTeam?.name || "TBD") : ((match as any).homeTeamName || homeTeam?.name || "TBD")}</span>
                              </div>
                              <div className="flex flex-col items-center">
                                <span className="text-[9px] font-black text-primary uppercase">VS</span>
                                <span className="text-[10px] text-white whitespace-nowrap">
                                  {new Date(match.date).toLocaleDateString()} - {new Date(match.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 flex-1 justify-end text-right overflow-hidden">
                                <span className="text-[10px] font-black uppercase truncate">{isSimulationMode ? (awayTeam?.name || "TBD") : ((match as any).awayTeamName || awayTeam?.name || "TBD")}</span>
                                {awayTeam?.flag?.startsWith('http') ? (
                                  <img src={awayTeam.flag} className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-xl shrink-0">{awayTeam?.flag || "🏳️"}</span>
                                )}
                              </div>
                            </div>
                          );
                        });
                    }
                    return (
                      <div className="col-span-full py-8 text-center bg-white/5 border border-dashed border-border/60">
                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest italic">No hay próximos encuentros programados</p>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Sidebar for players */}
            <div className="space-y-8 bg-sky-950/10 border border-sky-500/10 p-8">
              <div className="flex items-center gap-3 border-b border-sky-500/20 pb-4">
                <Trophy className="w-4 h-4 text-sky-400" />
                <span className="text-[9px]! font-black uppercase tracking-tight text-sky-400 leading-none block">Goleadores</span>
              </div>
              <div className="space-y-4">
                {currentScorers.length > 0 ? (
                  currentScorers.slice(0, 10).map((scorer, i) => (
                    <div key={i} className="flex items-center justify-between border-b border-sky-500/5 pb-3">
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-black text-sky-400/50">{(i+1).toString().padStart(2, '0')}</span>
                        <div className="flex flex-col">
                          <span className="text-[11px] font-black uppercase tracking-tight">{scorer.player.name}</span>
                          <div className="flex items-center gap-1.5">
                            {isSimulationMode ? <span>{scorer.team.crest}</span> : (scorer.team.crest && <img src={scorer.team.crest} className="w-3 h-3 object-contain" referrerPolicy="no-referrer" />)}
                            <span className="text-[9px] text-muted-foreground uppercase">{scorer.team.name}</span>
                          </div>
                        </div>
                      </div>
                      <div className="bg-sky-500/10 px-3 py-1 border border-sky-500/20">
                        <span className="text-[14px] font-black text-sky-400">{scorer.goals}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[9px] text-muted-foreground uppercase italic pb-10">Sin datos de goleadores</p>
                )}
              </div>
            </div>
          </div>
        </div>
        ) : activeTab === 'settings' ? (
          <div className="max-w-4xl mx-auto space-y-6 pb-16 pt-4">
            {/* Header section (Renaming - Only for Creator) */}
            {selectedLeague?.creatorId === user?.uid && (
              <div className="bg-card border border-border p-6 pb-5 space-y-4">
                <div className="flex items-center gap-3 border-b border-border pb-3">
                  <Edit className="w-5 h-5 text-primary" />
                  <h2 className="text-[14px] font-black uppercase tracking-widest text-primary">Gestionar Quiniela</h2>
                </div>
                
                <div className="space-y-2 max-w-xs">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Nombre de la Quiniela</label>
                    <span className="text-[9px] font-mono text-muted-foreground font-bold tracking-wider">
                      {editLeagueName.length}/10 CARACTERES
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input 
                      value={editLeagueName}
                      onChange={(e) => {
                        if (e.target.value.length <= 10) {
                          setEditLeagueName(e.target.value);
                        }
                      }}
                      maxLength={10}
                      className="h-10 text-[16px] md:text-[13px] font-black uppercase tracking-tight w-full max-w-[180px] rounded-none border border-border bg-background focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                    <Button 
                      onClick={updateLeagueName}
                      type="button"
                      size="icon"
                      className="h-10 w-10 flex items-center justify-center shadow-md shadow-primary/10 rounded-none bg-primary hover:bg-primary/95 text-primary-foreground focus:outline-none"
                      title="Guardar Cambios"
                    >
                      <Save className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Access Information section */}
            <div className="bg-card border border-border p-6 pb-5 space-y-4">
              <div className="flex items-center gap-3 border-b border-border pb-3">
                <Info className="w-5 h-5 text-amber-500" />
                <h3 className="text-[12px] font-black uppercase tracking-widest text-primary">Información de Acceso</h3>
              </div>
              <div className="space-y-3">
                 <p className="text-[11px] text-muted-foreground leading-relaxed uppercase font-bold">
                  Comparte el código con los Participantes
                </p>
                <div className="p-4 bg-black/20 border border-dashed border-primary/30 text-center space-y-3">
                  <p className="text-[16px] font-mono font-black text-primary select-all break-all">{selectedLeagueId}</p>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(selectedLeagueId || '');
                      toast.success('ID copiado');
                    }}
                    className="text-[10px] font-black uppercase h-9 border-primary/30 shadow-inner group transition-all"
                  >
                    <Share2 className="w-3 h-3 mr-2 group-hover:scale-110 transition-transform" />
                    Copiar ID
                  </Button>
                </div>
              </div>
            </div>



            <div className="bg-destructive/10 border border-destructive/30 p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1 text-center md:text-left">
                  <h3 className="text-[14px] font-black uppercase tracking-tight text-destructive">Zona de Peligro</h3>
                  <p className="text-[10px] text-muted-foreground font-bold uppercase">
                    {selectedLeague?.creatorId === user?.uid 
                      ? 'Eliminar permanentemente la quiniela y todo su progreso.' 
                      : 'Salir de esta quiniela. Ya no podrás ver sus datos a menos que te vuelvas a unir.'}
                  </p>
                </div>
                <Button 
                  variant="destructive"
                  onClick={() => {
                    setIsSettingsDeleteConfirmOpen(true);
                  }}
                  className="h-10 px-6 text-[10px] font-black uppercase tracking-widest"
                >
                  {selectedLeague?.creatorId === user?.uid ? 'Eliminar Quiniela' : 'Salir de la Quiniela'}
                </Button>
              </div>
            </div>
          </div>
        ) : activeTab === 'resultados' ? (
      <div className="space-y-12 max-w-5xl mx-auto w-full pt-4">
        <div className="space-y-20">
            <div className="space-y-8">
              <div className="flex items-center gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                <span className="text-[9px]! font-black uppercase tracking-tight leading-none block">
                  {isSimulationMode ? "Tablas de Clasificación (Simuladas)" : "Tablas de Clasificación Oficiales"}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {(() => {
                  const displayStandings = isSimulationMode 
                    ? computedStandings 
                    : (apiStandings.filter(s => s.type === 'TOTAL').length > 0 
                        ? apiStandings.filter(s => s.type === 'TOTAL') 
                        : computedStandings
                      );
                  return displayStandings.map((standing: any) => (
                    <div key={standing.group} className="bg-card border border-border overflow-hidden">
                      <div className="bg-primary/10 px-4 py-2 border-b border-border">
                        <span className="text-[10px] font-black uppercase tracking-widest text-primary">Grupo {standing.group.replace('GROUP_', '')}</span>
                      </div>
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent border-b border-border">
                            <TableHead className="text-[9px] font-black uppercase py-4">Equipo</TableHead>
                            <TableHead className="text-center text-[9px] font-black uppercase py-4">PJ</TableHead>
                            <TableHead className="text-center text-[9px] font-black uppercase py-4">DG</TableHead>
                            <TableHead className="text-right text-[9px] font-black uppercase py-4">PTS</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {standing.table.map((row: any) => {
                            const isStaticRow = isSimulationMode || !row.team;
                            return (
                              <TableRow key={isStaticRow ? row.id : row.team.id} className="hover:bg-white/5 border-b border-white/5">
                                <TableCell className="py-2">
                                  <div className="flex items-center gap-2">
                                    {isStaticRow ? (
                                      row.crest?.startsWith('http') ? (
                                        <img src={row.crest} className="w-4 h-4 object-contain" referrerPolicy="no-referrer" />
                                      ) : (
                                        <span className="text-lg">{row.crest}</span>
                                      )
                                    ) : (
                                      <img src={row.team.crest} className="w-4 h-4 object-contain" referrerPolicy="no-referrer" />
                                    )}
                                    <span className="text-[10px] font-bold uppercase truncate">
                                      {isStaticRow ? row.name : (row.team.shortName || row.team.name)}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-center font-mono text-[10px]">{row.playedGames}</TableCell>
                                <TableCell className="text-center font-mono text-[10px] text-zinc-400">
                                  {row.goalDifference !== undefined 
                                    ? (row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference) 
                                    : 0
                                  }
                                </TableCell>
                                <TableCell className="text-right font-black text-lime text-[11px]">{row.points}</TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  ));
                })()}
              </div>
            </div>

            <div className="space-y-12 pb-20">
              <div className="flex items-center gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                <span className="text-[9px]! font-black uppercase tracking-tight leading-none block">Llaves finales</span>
              </div>
              
              <div className="grid grid-cols-1 overflow-x-auto pb-6">
                <div className="flex min-w-[1200px] justify-between gap-8 h-auto">
                  {/* Round of 32 */}
                  <div className="flex flex-col gap-4 w-[220px]">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest text-center border-b border-border pb-2">Round of 32 (J4)</span>
                    <div className="space-y-3">
                      {(() => {
                        const knockoutMatches = isSimulationMode 
                          ? currentMatches.filter(m => m.matchday === 4)
                          : currentMatches.filter(m => (m.stage || m.group) === 'LAST_32' || m.matchday === 4);
                        
                        if (knockoutMatches.length > 0) {
                          return knockoutMatches.slice(0, 16).map(m => {
                            const home = currentTeams.find(t => t.id === m.homeTeamId);
                            const away = currentTeams.find(t => t.id === m.awayTeamId);
                            const isFinished = isSimulationMode ? new Date(m.date) < new Date(simulatedDate) : m.status === 'FINISHED';
                            return (
                              <div key={m.id} className="bg-card border border-border p-2 text-[9px] font-black uppercase tracking-tighter hover:border-primary/50 transition-all">
                                <div className="flex justify-between border-b border-white/5 pb-1 mb-1">
                                  <div className="flex items-center gap-1.5 overflow-hidden">
                                    {home?.flag?.startsWith('http') ? (
                                      <img src={home.flag} className="w-3.5 h-3.5 object-contain shrink-0" referrerPolicy="no-referrer" />
                                    ) : (
                                      <span className="text-[10px] grayscale-0">{home?.flag || '🏳️'}</span>
                                    )}
                                    <span className="truncate">{isSimulationMode ? home?.name : (m as any).homeTeamName}</span>
                                  </div>
                                  <span>{isFinished ? m.actualHomeScore : '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <div className="flex items-center gap-1.5 overflow-hidden">
                                    {away?.flag?.startsWith('http') ? (
                                      <img src={away.flag} className="w-3.5 h-3.5 object-contain shrink-0" referrerPolicy="no-referrer" />
                                    ) : (
                                      <span className="text-[10px] grayscale-0">{away?.flag || '🏳️'}</span>
                                    )}
                                    <span className="truncate">{isSimulationMode ? away?.name : (m as any).awayTeamName}</span>
                                  </div>
                                  <span>{isFinished ? m.actualAwayScore : '-'}</span>
                                </div>
                              </div>
                            );
                          });
                        }
                        return <div className="h-full flex items-center justify-center border border-dashed border-border opacity-30 italic text-[9px] uppercase font-black px-4 text-center">Datos por definir</div>;
                      })()}
                    </div>
                  </div>

                  {/* Round of 16 */}
                  <div className="flex flex-col gap-4 w-[220px]">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest text-center border-b border-border pb-2">Round of 16 (J5)</span>
                    <div className="space-y-8 mt-4">
                      {(() => {
                        const knockoutMatches = isSimulationMode 
                          ? currentMatches.filter(m => m.matchday === 5)
                          : currentMatches.filter(m => (m.stage || m.group) === 'LAST_16' || m.matchday === 5);
                        
                        if (knockoutMatches.length > 0) {
                          return knockoutMatches.slice(0, 8).map(m => {
                            const home = currentTeams.find(t => t.id === m.homeTeamId);
                            const away = currentTeams.find(t => t.id === m.awayTeamId);
                            const isFinished = isSimulationMode ? new Date(m.date) < new Date(simulatedDate) : m.status === 'FINISHED';
                            return (
                              <div key={m.id} className="bg-card border border-primary/20 p-3 text-[10px] font-black uppercase tracking-tighter shadow-[0_0_15px_rgba(237,28,36,0.05)]">
                                <div className="flex justify-between border-b border-white/5 pb-1 mb-1">
                                  <div className="flex items-center gap-2">
                                    {home?.flag?.startsWith('http') ? (
                                      <img src={home.flag} className="w-4 h-4 object-contain shrink-0" referrerPolicy="no-referrer" />
                                    ) : (
                                      <span className="text-xs">{home?.flag || '🏳️'}</span>
                                    )}
                                    <span>{isSimulationMode ? home?.name : (m as any).homeTeamName}</span>
                                  </div>
                                  <span className="text-primary">{isFinished ? m.actualHomeScore : '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <div className="flex items-center gap-2">
                                    {away?.flag?.startsWith('http') ? (
                                      <img src={away.flag} className="w-4 h-4 object-contain shrink-0" referrerPolicy="no-referrer" />
                                    ) : (
                                      <span className="text-xs">{away?.flag || '🏳️'}</span>
                                    )}
                                    <span>{isSimulationMode ? away?.name : (m as any).awayTeamName}</span>
                                  </div>
                                  <span className="text-primary">{isFinished ? m.actualAwayScore : '-'}</span>
                                </div>
                              </div>
                            );
                          });
                        }
                        return <div className="h-full flex items-center justify-center border border-dashed border-border opacity-30 italic text-[9px] uppercase font-black">Por definir</div>;
                      })()}
                    </div>
                  </div>

                  {/* Quarter Finals */}
                  <div className="flex flex-col gap-4 w-[220px]">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest text-center border-b border-border pb-2">Quarter Final (J6)</span>
                    <div className="space-y-20 mt-12">
                      {(() => {
                        const knockoutMatches = isSimulationMode 
                          ? currentMatches.filter(m => m.matchday === 6)
                          : currentMatches.filter(m => (m.stage || m.group) === 'QUARTER_FINALS' || m.matchday === 6);
                        
                        if (knockoutMatches.length > 0) {
                          return knockoutMatches.slice(0, 4).map(m => {
                            const home = currentTeams.find(t => t.id === m.homeTeamId);
                            const away = currentTeams.find(t => t.id === m.awayTeamId);
                            const isFinished = isSimulationMode ? new Date(m.date) < new Date(simulatedDate) : m.status === 'FINISHED';
                            return (
                              <div key={m.id} className="bg-primary/5 border border-primary/30 p-4 text-[11px] font-black uppercase tracking-tighter">
                                <div className="flex justify-between border-b border-primary/10 pb-2 mb-2">
                                  <div className="flex items-center gap-2">
                                    {home?.flag?.startsWith('http') ? (
                                      <img src={home.flag} className="w-5 h-5 object-contain shrink-0" referrerPolicy="no-referrer" />
                                    ) : (
                                      <span className="text-base">{home?.flag || '🏳️'}</span>
                                    )}
                                    <span>{isSimulationMode ? home?.name : (m as any).homeTeamName}</span>
                                  </div>
                                  <span>{isFinished ? m.actualHomeScore : '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <div className="flex items-center gap-2">
                                    {away?.flag?.startsWith('http') ? (
                                      <img src={away.flag} className="w-5 h-5 object-contain shrink-0" referrerPolicy="no-referrer" />
                                    ) : (
                                      <span className="text-base">{away?.flag || '🏳️'}</span>
                                    )}
                                    <span>{isSimulationMode ? away?.name : (m as any).awayTeamName}</span>
                                  </div>
                                  <span>{isFinished ? m.actualAwayScore : '-'}</span>
                                </div>
                              </div>
                            );
                          });
                        }
                        return <div className="h-full flex items-center justify-center border border-dashed border-border opacity-30 italic text-[9px] uppercase font-black">Por definir</div>;
                      })()}
                    </div>
                  </div>

                  {/* Semi Finals */}
                  <div className="flex flex-col gap-4 w-[220px]">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest text-center border-b border-border pb-2">Semi Final (J7)</span>
                    <div className="space-y-40 mt-24">
                      {(() => {
                        const knockoutMatches = isSimulationMode 
                          ? currentMatches.filter(m => m.matchday === 7)
                          : currentMatches.filter(m => (m.stage || m.group) === 'SEMI_FINALS' || m.matchday === 7);
                        
                        if (knockoutMatches.length > 0) {
                          return knockoutMatches.slice(0, 2).map(m => {
                            const home = currentTeams.find(t => t.id === m.homeTeamId);
                            const away = currentTeams.find(t => t.id === m.awayTeamId);
                            const isFinished = isSimulationMode ? new Date(m.date) < new Date(simulatedDate) : m.status === 'FINISHED';
                            return (
                              <div key={m.id} className="bg-primary/10 border-2 border-primary/40 p-5 text-[12px] font-black uppercase tracking-tighter">
                                <div className="flex justify-between border-b border-primary/20 pb-2 mb-2">
                                  <div className="flex items-center gap-3">
                                    {home?.flag?.startsWith('http') ? (
                                      <img src={home.flag} className="w-6 h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
                                    ) : (
                                      <span className="text-xl">{home?.flag || '🏳️'}</span>
                                    )}
                                    <span>{isSimulationMode ? home?.name : (m as any).homeTeamName}</span>
                                  </div>
                                  <span className="text-lime">{isFinished ? m.actualHomeScore : '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <div className="flex items-center gap-3">
                                    {away?.flag?.startsWith('http') ? (
                                      <img src={away.flag} className="w-6 h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
                                    ) : (
                                      <span className="text-xl">{away?.flag || '🏳️'}</span>
                                    )}
                                    <span>{isSimulationMode ? away?.name : (m as any).awayTeamName}</span>
                                  </div>
                                  <span className="text-lime">{isFinished ? m.actualAwayScore : '-'}</span>
                                </div>
                              </div>
                            );
                          });
                        }
                        return <div className="h-full flex items-center justify-center border border-dashed border-border opacity-30 italic text-[9px] uppercase font-black">Por definir</div>;
                      })()}
                    </div>
                  </div>

                  {/* Final */}
                  <div className="flex flex-col gap-4 w-[220px]">
                    <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em] text-center border-b-2 border-primary pb-2">Final (J8)</span>
                    <div className="flex flex-col items-center gap-4 mt-[90px]">
                      <Trophy className="w-12 h-12 text-primary animate-bounce mb-4" />
                      {(() => {
                        const finalMatches = currentMatches.filter(m => {
                          const isThirdPlace = m.group === 'THIRD_PLACE' || m.id === 'm537389' || (m.group || '').toLowerCase().includes('tercer') || (m.group || '').toLowerCase().includes('third');
                          return m.matchday === 8 && !isThirdPlace;
                        });
                        
                        return finalMatches.map(m => {
                          const home = currentTeams.find(t => t.id === m.homeTeamId);
                          const away = currentTeams.find(t => t.id === m.awayTeamId);
                          const isFinished = isSimulationMode ? new Date(m.date) < new Date(simulatedDate) : m.status === 'FINISHED';
                          return (
                            <div key={m.id} className="w-full bg-gradient-to-br from-primary/20 to-purple/20 border-2 border-primary p-6 rounded-none text-[14px] font-black uppercase text-center">
                              <div className="flex flex-col items-center gap-2 mb-2">
                                {home?.flag?.startsWith('http') ? (
                                  <img src={home.flag} className="w-12 h-12 object-contain" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-4xl mb-1">{home?.flag || '🏳️'}</span>
                                )}
                                <span>{isSimulationMode ? home?.name : (m as any).homeTeamName}</span>
                              </div>
                              <div className="text-4xl text-primary my-4">
                                {isFinished ? (m.actualHomeScore ?? '-') : '-'} : {isFinished ? (m.actualAwayScore ?? '-') : '-'}
                              </div>
                              <div className="flex flex-col items-center gap-2">
                                {away?.flag?.startsWith('http') ? (
                                  <img src={away.flag} className="w-12 h-12 object-contain" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-4xl mb-1">{away?.flag || '🏳️'}</span>
                                )}
                                <span>{isSimulationMode ? away?.name : (m as any).awayTeamName}</span>
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'estadisticas' ? (
          <div className="space-y-12 max-w-5xl mx-auto w-full pt-4 px-4 sm:px-0">
            {/* Header section */}
            <div className="flex items-center justify-center md:justify-start gap-2">
              <Brain className="w-3.5 h-3.5 text-primary" />
              <h2 className="text-[10px] font-black uppercase tracking-wider">
                Estadísticas de la Quiniela ({leagueStats.totalParticipants} {leagueStats.totalParticipants === 1 ? 'participante' : 'participantes'})
              </h2>
            </div>

            {/* Pillar 1: Key Metrics Grid (Bento style) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Card 1: Exact Hitrate */}
              <Card className="bg-zinc-950 border border-border flex flex-col justify-between p-6 rounded-none">
                <div className="space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Marcadores Exactos</span>
                    <Target className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="flex items-center gap-4 py-2">
                    {/* SVG Circular Progress */}
                    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90">
                        <circle cx="32" cy="32" r="28" className="stroke-white/5 fill-none" strokeWidth="4" />
                        <circle 
                          cx="32" 
                          cy="32" 
                          r="28" 
                          className="stroke-purple-500 fill-none" 
                          strokeWidth="4" 
                          strokeDasharray="175.9" 
                          strokeDashoffset={(175.9 - (175.9 * leagueStats.averageExactPercent) / 100).toFixed(1)} 
                        />
                      </svg>
                      <span className="absolute text-[12px] font-black">{leagueStats.averageExactPercent.toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-[24px] font-black text-purple-400 block leading-none">{leagueStats.totalExactScores}</span>
                      <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-1 block">ACIERTO TOTAL</span>
                    </div>
                  </div>
                </div>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest leading-relaxed mt-4">
                  Porcentaje de predicciones que acertaron el marcador exacto (+3 PTS).
                </p>
              </Card>

              {/* Card 2: Winner Hitrate */}
              <Card className="bg-zinc-950 border border-border flex flex-col justify-between p-6 rounded-none">
                <div className="space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Ganador / Tendencia</span>
                    <Flame className="w-4 h-4 text-lime" />
                  </div>
                  <div className="flex items-center gap-4 py-2">
                    {/* SVG Circular Progress */}
                    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90">
                        <circle cx="32" cy="32" r="28" className="stroke-white/5 fill-none" strokeWidth="4" />
                        <circle 
                          cx="32" 
                          cy="32" 
                          r="28" 
                          className="stroke-lime fill-none" 
                          strokeWidth="4" 
                          strokeDasharray="175.9" 
                          strokeDashoffset={(175.9 - (175.9 * leagueStats.averageWinnerPercent) / 100).toFixed(1)} 
                        />
                      </svg>
                      <span className="absolute text-[12px] font-black">{leagueStats.averageWinnerPercent.toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-[24px] font-black text-lime block leading-none">{leagueStats.totalExactScores + leagueStats.totalCorrectWinners}</span>
                      <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-1 block">ACIERTO TOTAL</span>
                    </div>
                  </div>
                </div>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest leading-relaxed mt-4">
                  Porcentaje de predicciones que acertaron la tendencia (ganador o empate).
                </p>
              </Card>

              {/* Card 3: Participation & General (Donut / Pie Chart) */}
              <Card className="bg-zinc-950 border border-border flex flex-col justify-between p-6 rounded-none">
                <div className="space-y-4">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Distribución de Aciertos</span>
                    <BarChart2 className="w-4 h-4 text-primary" />
                  </div>
                  
                  {(() => {
                    const finishedCount = leagueStats.finishedPredictionsCount;
                    const count3 = leagueStats.totalExactScores;
                    const count1 = leagueStats.totalCorrectWinners;
                    const count0 = leagueStats.totalIncorrect;

                    const pct3 = finishedCount > 0 ? (count3 / finishedCount) * 100 : 0;
                    const pct1 = finishedCount > 0 ? (count1 / finishedCount) * 100 : 0;
                    const pct0 = finishedCount > 0 ? (count0 / finishedCount) * 100 : 0;

                    return (
                      <div className="flex items-center gap-5 py-1">
                        {/* Donut Chart visual using highly reliable SVG */}
                        <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                          <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90 transition-transform duration-300 hover:scale-105">
                            {finishedCount === 0 ? (
                              <circle
                                cx="18"
                                cy="18"
                                r="15.9155"
                                fill="none"
                                stroke="#52525b"
                                strokeWidth="4.2"
                              />
                            ) : (
                              <>
                                {/* Gray segment (0 PTS) */}
                                {pct0 > 0 && (
                                  <circle
                                    cx="18"
                                    cy="18"
                                    r="15.9155"
                                    fill="none"
                                    stroke="#52525b"
                                    strokeWidth="4.2"
                                    strokeDasharray={`${pct0} 100`}
                                    strokeDashoffset={-(pct3 + pct1)}
                                  />
                                )}
                                {/* Yellow segment (1 PT) */}
                                {pct1 > 0 && (
                                  <circle
                                    cx="18"
                                    cy="18"
                                    r="15.9155"
                                    fill="none"
                                    stroke="#d4e029"
                                    strokeWidth="4.2"
                                    strokeDasharray={`${pct1} 100`}
                                    strokeDashoffset={-pct3}
                                  />
                                )}
                                {/* Purple segment (3 PTS) */}
                                {pct3 > 0 && (
                                  <circle
                                    cx="18"
                                    cy="18"
                                    r="15.9155"
                                    fill="none"
                                    stroke="#a855f7"
                                    strokeWidth="4.2"
                                    strokeDasharray={`${pct3} 100`}
                                    strokeDashoffset={0}
                                  />
                                )}
                              </>
                            )}
                          </svg>
                          {/* Concentric inner circle for donut rendering */}
                          <div className="absolute w-12 h-12 rounded-full bg-zinc-950 flex flex-col items-center justify-center">
                            <span className="text-[14px] font-black leading-none">{finishedCount}</span>
                            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5 text-center">Evaluados</span>
                          </div>
                        </div>

                        {/* Custom Legend */}
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shrink-0" />
                              <span className="text-[10px] font-black text-muted-foreground uppercase truncate">Exacto</span>
                            </div>
                            <span className="text-[10px] font-black text-purple-400 pl-2 shrink-0">
                              {count3} <span className="font-bold text-muted-foreground">({pct3.toFixed(0)}%)</span>
                            </span>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#d4e029] shrink-0" />
                              <span className="text-[10px] font-black text-muted-foreground uppercase truncate">Ganador</span>
                            </div>
                            <span className="text-[10px] font-black text-[#d4e029] pl-2 shrink-0">
                              {count1} <span className="font-bold text-muted-foreground">({pct1.toFixed(0)}%)</span>
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-full bg-zinc-600 shrink-0" />
                              <span className="text-[10px] font-black text-muted-foreground uppercase truncate">Fallidos</span>
                            </div>
                            <span className="text-[10px] font-black text-zinc-400 pl-2 shrink-0">
                              {count0} <span className="font-bold text-muted-foreground">({pct0.toFixed(0)}%)</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider leading-relaxed mt-4">
                  Distribución general de los pronósticos de la liga sobre partidos evaluados.
                </p>
              </Card>
            </div>

            {/* Dynamic Position Evolution (Leaderboard Race & Progression) */}
            {evolutionData && evolutionData.length > 1 ? (() => {
              const finalStep = evolutionData[evolutionData.length - 1];
              const overallTop5 = finalStep.participants.slice(0, 5);
              const maxPointsReached = Math.max(...evolutionData.map(step => Math.max(...step.participants.map(p => p.points), 0)), 10);
              
              // Helper to assign colors to participants
              const getParticipantColor = (index: number) => {
                const colors = ['#a855f7', '#a3e635', '#06b6d4', '#f97316', '#f43f5e'];
                return colors[index % colors.length];
              };

              const lastStepIdx = evolutionData.length - 1;

              // Active step details
              const currentStep = evolutionData[animStep] || evolutionData[0];
              const activeStepParticipants = currentStep.participants.slice(0, 5);

              return (
                <div className="space-y-4 col-span-full border border-zinc-900 bg-zinc-950/20 px-2 py-4 md:p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-900 pb-4 px-2 md:px-0">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-purple-400 animate-pulse" />
                        <h3 className="text-sm font-black uppercase tracking-wider text-white">Carrera de Puestos y Evolución</h3>
                      </div>
                      <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">
                        Visualiza la evolución de los primeros 5 puestos día tras día a lo largo de la Quiniela
                      </p>
                    </div>

                    {/* Controls Toolbar */}
                    <div className="flex flex-wrap items-center gap-3">
                      {/* Play/Pause Button */}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (animStep >= evolutionData.length - 1) {
                            setAnimStep(0);
                          }
                          setIsAnimPlaying(!isAnimPlaying);
                        }}
                        className={`h-9 px-3 rounded-none uppercase font-black text-[9px] tracking-widest flex items-center gap-1.5 transition-all ${
                          isAnimPlaying ? 'bg-purple-950/50 border-purple-500 text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.15)]' : 'border-zinc-800'
                        }`}
                      >
                        {isAnimPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                        {isAnimPlaying ? 'Pause' : 'Play'}
                      </Button>



                      {/* Manual Step controls */}
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="outline"
                          disabled={animStep === 0 || isAnimPlaying}
                          onClick={() => setAnimStep(prev => prev - 1)}
                          className="w-9 h-9 border-zinc-800 rounded-none disabled:opacity-40"
                        >
                          <ChevronLeft className="w-4 h-4 text-muted-foreground" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          disabled={animStep === lastStepIdx || isAnimPlaying}
                          onClick={() => setAnimStep(prev => prev + 1)}
                          className="w-9 h-9 border-zinc-800 rounded-none disabled:opacity-40"
                        >
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => {
                            setIsAnimPlaying(false);
                            setAnimStep(0);
                          }}
                          className="w-9 h-9 border-zinc-800 rounded-none"
                          title="Reiniciar"
                        >
                          <RotateCcw className="w-4 h-4 text-muted-foreground" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Slider scrub bar */}
                  <div className="bg-zinc-950/80 border border-zinc-900 px-2 py-2.5 md:px-4 md:py-3 flex items-center gap-2 md:gap-4">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest shrink-0 w-24">
                      {currentStep.label === 'Inicio' ? 'DÍA: INICIO' : `DÍA: ${currentStep.label.toUpperCase()}`}
                    </span>
                    <input
                      type="range"
                      min="0"
                      max={lastStepIdx}
                      value={animStep}
                      onChange={(e) => {
                        setIsAnimPlaying(false);
                        setAnimStep(Number(e.target.value));
                      }}
                      className="flex-1 accent-purple-500 h-1 bg-zinc-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Main Visualization Area */}
                  <div className="max-w-3xl mx-auto space-y-4 pt-2">
                    <div className="flex items-center justify-between border-b border-zinc-900 pb-2 px-2 md:px-0">
                      <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                        Clasificación del Día
                      </span>
                    </div>

                    {/* Animated Top 5 Rows container */}
                    <div className="space-y-3 relative">
                      <AnimatePresence mode="popLayout">
                        {activeStepParticipants.map((p, idx) => {
                          const overallIdx = overallTop5.findIndex(o => o.uid === p.uid);
                          const color = overallIdx !== -1 ? getParticipantColor(overallIdx) : '#a1a1aa';
                          
                          // Check rank change relative to previous step to draw badge arrows
                          const previousRank = animStep > 0 
                            ? evolutionData[animStep - 1].participants.find(prev => prev.uid === p.uid)?.rank 
                            : p.rank;
                          const rankDiff = previousRank ? previousRank - p.rank : 0;

                          return (
                            <motion.div
                              layout
                              key={p.uid}
                              transition={{ type: "spring", stiffness: 350, damping: 30 }}
                              className="flex items-center gap-1.5 md:gap-3 bg-zinc-950/40 border border-zinc-900/60 px-0 py-2 md:px-0 md:py-3 relative rounded-none h-12 md:h-14"
                            >
                              {/* Rank indicators */}
                              <div className="flex flex-col items-center justify-center shrink-0 w-7 md:w-10">
                                <span className={`text-xs md:text-sm font-black leading-none ${
                                  p.rank === 1 ? 'text-yellow-400' :
                                  p.rank === 2 ? 'text-zinc-300' :
                                  p.rank === 3 ? 'text-amber-600' :
                                  'text-muted-foreground'
                                }`}>
                                  #{p.rank}
                                </span>
                                {rankDiff !== 0 && (
                                  <span className={`text-[8px] font-black leading-none mt-0.5 flex items-center ${
                                    rankDiff > 0 ? 'text-green-500' : 'text-red-500'
                                  }`}>
                                    {rankDiff > 0 ? `▲${rankDiff}` : `▼${Math.abs(rankDiff)}`}
                                  </span>
                                )}
                              </div>

                              {/* Avatar */}
                              <img 
                                src={p.photoURL || getAvatarForUser(p.name)} 
                                className="w-7 h-7 md:w-10 md:h-10 rounded-full border border-zinc-800 object-cover shrink-0"
                                onError={(e) => { (e.target as HTMLImageElement).src = getAvatarForUser(p.name); }}
                              />

                              {/* Name, Progress bar & Scores */}
                              <div className="flex-1 min-w-0 space-y-0.5 md:space-y-1">
                                <div className="flex justify-between items-center gap-2">
                                  <span className="text-[10px] md:text-xs font-black uppercase text-zinc-200 truncate">{p.name}</span>
                                  <span className="text-[10px] md:text-xs font-mono font-black shrink-0" style={{ color }}>
                                    {p.points} <span className="text-[8px] text-muted-foreground/80">PTS</span>
                                  </span>
                                </div>
                                
                                {/* Bar gauge */}
                                <div className="w-full bg-zinc-900/40 h-1.5 md:h-2.5 border border-zinc-900 relative">
                                  <motion.div 
                                    initial={{ width: 0 }}
                                    animate={{ width: `${(p.points / maxPointsReached) * 100}%` }}
                                    transition={{ type: "spring", stiffness: 80, damping: 15 }}
                                    className="h-full"
                                    style={{ backgroundColor: color }}
                                  />
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              );
            })() : (
              <div className="col-span-full">
                <Card className="p-8 border border-zinc-900 bg-zinc-950/20 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="text-3xl">📈</div>
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Evolución de Clasificación</h4>
                    <p className="text-[9px] text-muted-foreground/60 max-w-sm uppercase font-black tracking-widest leading-relaxed">
                      Aún no hay suficientes partidos evaluados en la liga activa para graficar la evolución día a día. Los datos aparecerán automáticamente en esta sección una vez se completen y evalúen los partidos.
                    </p>
                  </div>
                </Card>
              </div>
            )}

            {/* Pillar 2: Distinctive High-Performing Stars */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-primary animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest block leading-none">Distinciones de Rendimiento</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Star 1: Exact King */}
                <div className="bg-purple-950/20 border border-purple-500/20 p-5 flex items-center gap-4 relative overflow-hidden rounded-none">
                  <div className="absolute right-0 top-0 translate-x-2 -translate-y-2 text-purple-500/10 font-bold text-7xl select-none pointer-events-none font-black">🎯</div>
                  <img 
                    src={leagueStats.bestExactParticipantPhoto || getAvatarForUser(leagueStats.bestExactParticipantName)} 
                    className="w-12 h-12 rounded-full border border-purple-500/30 bg-zinc-900 object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => { (e.target as HTMLImageElement).src = getAvatarForUser(leagueStats.bestExactParticipantName); }}
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[8px] font-black text-purple-400 uppercase tracking-widest block mb-0.5">Especialista en Marcador</span>
                    <span className="text-[13px] font-black text-foreground uppercase block truncate">{leagueStats.bestExactParticipantName}</span>
                    <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase mt-1 block">
                      {leagueStats.bestExactCount > 0 ? `${leagueStats.bestExactCount} exactos` : 'Sin datos'}
                    </span>
                  </div>
                </div>

                {/* Star 2: Winner/Draw King */}
                <div className="bg-lime/5 border border-lime/20 p-5 flex items-center gap-4 relative overflow-hidden rounded-none">
                  <div className="absolute right-0 top-0 translate-x-3 -translate-y-2 text-lime/10 font-bold text-7xl select-none pointer-events-none font-black">🏁</div>
                  <img 
                    src={leagueStats.bestWinnerParticipantPhoto || getAvatarForUser(leagueStats.bestWinnerParticipantName)} 
                    className="w-12 h-12 rounded-full border border-lime/30 bg-zinc-900 object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => { (e.target as HTMLImageElement).src = getAvatarForUser(leagueStats.bestWinnerParticipantName); }}
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[8px] font-black text-lime uppercase tracking-widest block mb-0.5">As de Tendencias</span>
                    <span className="text-[13px] font-black text-foreground uppercase block truncate">{leagueStats.bestWinnerParticipantName}</span>
                    <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase mt-1 block">
                      {leagueStats.bestWinnerCount > 0 ? `${leagueStats.bestWinnerCount + leagueStats.bestExactCount} acertados` : 'Sin datos'}
                    </span>
                  </div>
                </div>

                {/* Star 3: Low hits (Menos asertivo) */}
                <div className="bg-amber-500/5 border border-amber-500/20 p-5 flex items-center gap-4 relative overflow-hidden rounded-none">
                  <div className="absolute right-0 top-0 translate-x-2 -translate-y-2 text-amber-500/10 font-bold text-7xl select-none pointer-events-none font-black">🧭</div>
                  <img 
                    src={leagueStats.worstWinnerParticipantPhoto || getAvatarForUser(leagueStats.worstWinnerParticipantName)} 
                    className="w-12 h-12 rounded-full border border-amber-500/30 bg-zinc-900 object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => { (e.target as HTMLImageElement).src = getAvatarForUser(leagueStats.worstWinnerParticipantName); }}
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest block mb-0.5">Menos aciertos</span>
                    <span className="text-[13px] font-black text-foreground uppercase block truncate">{leagueStats.worstWinnerParticipantName}</span>
                    <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase mt-1 block">
                      {leagueStats.worstWinnerCount >= 0 ? `${leagueStats.worstWinnerCount} aciertos` : 'Sin datos'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Pillar 3: Match Predictability (Surprising vs Predictable) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Easiest/Predictable Matches */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-lime animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-widest block leading-none">Partidos Más Predecibles (Tendencia Acertada)</span>
                </div>
                <div className="space-y-4 bg-zinc-950 border border-border p-5 rounded-none">
                  {leagueStats.mostPredictableMatches.length === 0 ? (
                    <div className="text-center py-8">
                      <span className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">Aún no hay partidos terminados</span>
                    </div>
                  ) : (
                    leagueStats.mostPredictableMatches.map((m: any) => (
                      <div key={m.matchId} className="flex items-center justify-between border-b border-white/5 pb-3.5 last:border-0 last:pb-0">
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          {/* Flags layout */}
                          <div className="flex -space-x-1 px-1 shrink-0">
                            {m.homeTeamFlag?.startsWith('http') ? (
                              <img src={m.homeTeamFlag} className="w-5.5 h-5.5 object-contain rounded-full border border-black/40 bg-zinc-900" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-lg leading-none">{m.homeTeamFlag || '🏳️'}</span>
                            )}
                            {m.awayTeamFlag?.startsWith('http') ? (
                              <img src={m.awayTeamFlag} className="w-5.5 h-5.5 object-contain rounded-full border border-black/40 bg-zinc-900" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-lg leading-none">{m.awayTeamFlag || '🏳️'}</span>
                            )}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[11px] font-black uppercase truncate text-foreground leading-tight">
                              {m.homeTeamName} vs {m.awayTeamName}
                            </span>
                            <span className="text-[8px] font-black uppercase font-mono text-muted-foreground mt-1">
                              RESULTADO REAL: {m.actualHomeScore} - {m.actualAwayScore}
                            </span>
                          </div>
                        </div>
                        <div className="text-right pl-4">
                          <span className="text-[13.5px] font-black text-lime block leading-none">{m.correctPercent.toFixed(0)}%</span>
                          <span className="text-[8px] font-mono font-bold text-muted-foreground uppercase mt-0.5 block tracking-tighter">
                            {m.correctCount} DE {m.totalGuessed} ACERTARON
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Toughest/Upset Matches */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-widest block leading-none">Mayores Sorpresas (Tendencia Fallada)</span>
                </div>
                <div className="space-y-4 bg-zinc-950 border border-border p-5 rounded-none">
                  {leagueStats.mostSurprisingMatches.length === 0 ? (
                    <div className="text-center py-8">
                      <span className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">Aún no hay partidos terminados</span>
                    </div>
                  ) : (
                    leagueStats.mostSurprisingMatches.map((m: any) => (
                      <div key={m.matchId} className="flex items-center justify-between border-b border-white/5 pb-3.5 last:border-0 last:pb-0">
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          {/* Flags layout */}
                          <div className="flex -space-x-1 px-1 shrink-0">
                            {m.homeTeamFlag?.startsWith('http') ? (
                              <img src={m.homeTeamFlag} className="w-5.5 h-5.5 object-contain rounded-full border border-black/40 bg-zinc-900" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-lg leading-none">{m.homeTeamFlag || '🏳️'}</span>
                            )}
                            {m.awayTeamFlag?.startsWith('http') ? (
                              <img src={m.awayTeamFlag} className="w-5.5 h-5.5 object-contain rounded-full border border-black/40 bg-zinc-900" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-lg leading-none">{m.awayTeamFlag || '🏳️'}</span>
                            )}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[11px] font-black uppercase truncate text-foreground leading-tight">
                              {m.homeTeamName} vs {m.awayTeamName}
                            </span>
                            <span className="text-[8px] font-black uppercase font-mono text-muted-foreground mt-1">
                              RESULTADO REAL: {m.actualHomeScore} - {m.actualAwayScore}
                            </span>
                          </div>
                        </div>
                        <div className="text-right pl-4">
                          <span className="text-[13.5px] font-black text-red-500 block leading-none">{m.correctPercent.toFixed(0)}%</span>
                          <span className="text-[8px] font-mono font-bold text-muted-foreground uppercase mt-0.5 block tracking-tighter">
                            {m.correctCount} DE {m.totalGuessed} ACERTARON
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Pillar 4: Detailed Breakdown Grid/Table per participant */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <TableIcon className="w-4 h-4 text-primary" />
                <span className="text-[10px] font-black uppercase tracking-widest block leading-none">Rendimiento Detallado por Participante</span>
              </div>
              <div className="bg-card border border-border overflow-hidden rounded-none">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b border-border">
                        <TableHead className="text-[10px] font-black uppercase py-4 px-4">Participante</TableHead>
                        <TableHead className="text-right text-[10px] font-black uppercase py-4 px-4">Partidos</TableHead>
                        <TableHead className="text-right text-[10px] font-black uppercase py-4 px-4">Exacto</TableHead>
                        <TableHead className="text-right text-[10px] font-black uppercase py-4 px-4">Ganador</TableHead>
                        <TableHead className="text-right text-[10px] font-black uppercase py-4 px-4">Fallidos</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {leagueStats.participantsBreakdown.map((row: any) => (
                        <TableRow key={row.uid} className="hover:bg-white/5 border-b border-white/5 transition-colors">
                          <TableCell className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <img 
                                src={row.photoURL || getAvatarForUser(row.displayName)} 
                                className="w-8 h-8 rounded-full border border-border" 
                                referrerPolicy="no-referrer"
                                onError={(e) => { (e.target as HTMLImageElement).src = getAvatarForUser(row.displayName); }}
                              />
                              <span className="text-[12px] font-black uppercase">
                                {row.displayName}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="py-4 px-4 text-right text-[12px] font-bold text-muted-foreground">
                            {row.finishedPredsCount} <span className="text-[10px] text-muted-foreground/80 ml-1">(100%)</span>
                          </TableCell>
                          <TableCell className="py-4 px-4 text-right text-[12px] font-black text-purple-400">
                            {row.correctResults} <span className="text-[10px] text-purple-400/80 font-bold ml-1">({row.exactPct.toFixed(1)}%)</span>
                          </TableCell>
                          <TableCell className="py-4 px-4 text-right text-[12px] font-black text-[#d4e029]">
                            {row.correctWinners} <span className="text-[10px] text-[#d4e029]/80 font-bold ml-1">({row.winnerPct.toFixed(1)}%)</span>
                          </TableCell>
                          <TableCell className="py-4 px-4 text-right text-[12px] font-black text-zinc-400">
                            {row.incorrectResults} <span className="text-[10px] text-zinc-400/80 font-bold ml-1">({row.incorrectPct.toFixed(1)}%)</span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </>
    )}
    </main>

    {/* Congratulations Podium Modal */}
    <AnimatePresence>
      {showCongratsPopup && leaderboard && leaderboard.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="bg-[#09090b] border border-zinc-800 p-6 sm:p-10 max-w-2xl w-full rounded-2xl relative space-y-8 shadow-[0_0_50px_rgba(0,245,212,0.15)] overflow-hidden text-left"
          >
            {/* Background glowing gradients */}
            <div className="absolute top-[-50px] left-[-50px] w-48 h-48 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-[-50px] right-[-50px] w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
            
            {/* Sparkles / Celebratory icons */}
            <div className="absolute top-4 right-4 flex items-center gap-1.5 text-yellow-500/40">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div className="absolute bottom-4 left-4 flex items-center gap-1.5 text-[#00F5D4]/40">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>

            <div className="text-center space-y-3 relative z-10">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 mb-2">
                <Trophy className="w-8 h-8 animate-bounce" />
              </div>
              <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
                ¡Felicidades a los Líderes!
              </h2>
              <p className="text-[11px] sm:text-xs text-muted-foreground uppercase font-bold tracking-widest max-w-md mx-auto leading-relaxed">
                Reconocimiento especial a los tres mejores participantes de la quiniela {activeLeague?.name ? `"${activeLeague.name}"` : ""}.
              </p>
            </div>

            {/* Podium Container */}
            <div className="grid grid-cols-3 gap-3 sm:gap-6 items-end pt-8 max-w-md sm:max-w-xl mx-auto relative z-10">
              {/* 2nd Place (Left) */}
              <div className="flex flex-col items-center">
                {leaderboard[1] ? (
                  <div className="text-center w-full space-y-3">
                    <div className="relative inline-block">
                      <img
                        src={leaderboard[1].photoURL || getAvatarForUser(leaderboard[1].displayName || 'Anónimo')}
                        className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-4 border-slate-400 bg-zinc-900 object-cover mx-auto shadow-lg"
                        onError={(e) => { (e.target as HTMLImageElement).src = getAvatarForUser(leaderboard[1]?.displayName || 'Anónimo'); }}
                      />
                      <span className="absolute -top-2 -right-1.5 bg-slate-400 text-zinc-950 font-black text-[9px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-zinc-950">
                        2
                      </span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-slate-300 truncate max-w-[80px] sm:max-w-[120px] mx-auto">
                        {leaderboard[1].displayName || 'Anónimo'}
                      </p>
                      <p className="text-[10px] sm:text-[11px] font-bold text-slate-400">
                        {leaderboard[1].totalPoints} PTS
                      </p>
                    </div>
                    {/* Visual Podium Block */}
                    <div className="bg-gradient-to-t from-zinc-900 to-zinc-800 border-t-2 border-slate-400 h-16 sm:h-24 w-full flex items-center justify-center shadow-md">
                      <div className="text-center font-black text-slate-400/80 text-[18px] sm:text-[28px] tracking-tighter">
                        🥈
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-28 sm:h-36 w-full opacity-20 border border-dashed border-zinc-800 rounded-lg animate-pulse" />
                )}
              </div>

              {/* 1st Place (Center - Taller & Highlighted) */}
              <div className="flex flex-col items-center">
                {leaderboard[0] ? (
                  <div className="text-center w-full space-y-3">
                    <div className="relative inline-block scale-110 sm:scale-115">
                      <img
                        src={leaderboard[0].photoURL || getAvatarForUser(leaderboard[0].displayName || 'Anónimo')}
                        className="w-14 h-14 sm:w-20 sm:h-20 rounded-full border-4 border-yellow-400 bg-zinc-900 object-cover mx-auto shadow-xl shadow-yellow-500/10"
                        onError={(e) => { (e.target as HTMLImageElement).src = getAvatarForUser(leaderboard[0]?.displayName || 'Anónimo'); }}
                      />
                      <span className="absolute -top-2.5 -right-2 bg-yellow-400 text-zinc-950 font-black text-[10px] w-6 h-6 rounded-full flex items-center justify-center border-2 border-zinc-950">
                        1
                      </span>
                    </div>
                    <div className="space-y-1 pt-1.5">
                      <p className="text-xs sm:text-[14px] font-black uppercase tracking-wider text-yellow-400 truncate max-w-[90px] sm:max-w-[145px] mx-auto">
                        {leaderboard[0].displayName || 'Anónimo'}
                      </p>
                      <p className="text-[11px] sm:text-xs font-extrabold text-yellow-500">
                        {leaderboard[0].totalPoints} PTS
                      </p>
                    </div>
                    {/* Visual Podium Block */}
                    <div className="bg-gradient-to-t from-zinc-900 to-zinc-800 border-t-4 border-yellow-400 h-24 sm:h-36 w-full flex items-center justify-center shadow-xl shadow-yellow-500/5">
                      <div className="text-center font-black text-yellow-500 text-[24px] sm:text-[38px] tracking-tighter">
                        👑
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* 3rd Place (Right) */}
              <div className="flex flex-col items-center">
                {leaderboard[2] ? (
                  <div className="text-center w-full space-y-3">
                    <div className="relative inline-block">
                      <img
                        src={leaderboard[2].photoURL || getAvatarForUser(leaderboard[2].displayName || 'Anónimo')}
                        className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-4 border-amber-600 bg-zinc-900 object-cover mx-auto shadow-lg"
                        onError={(e) => { (e.target as HTMLImageElement).src = getAvatarForUser(leaderboard[2]?.displayName || 'Anónimo'); }}
                      />
                      <span className="absolute -top-2 -right-1.5 bg-amber-600 text-zinc-950 font-black text-[9px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-zinc-950">
                        3
                      </span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-amber-600 truncate max-w-[80px] sm:max-w-[120px] mx-auto">
                        {leaderboard[2].displayName || 'Anónimo'}
                      </p>
                      <p className="text-[10px] sm:text-[11px] font-bold text-amber-700">
                        {leaderboard[2].totalPoints} PTS
                      </p>
                    </div>
                    {/* Visual Podium Block */}
                    <div className="bg-gradient-to-t from-zinc-900 to-zinc-800 border-t-2 border-amber-600 h-12 sm:h-20 w-full flex items-center justify-center shadow-md">
                      <div className="text-center font-black text-amber-700/80 text-[18px] sm:text-[28px] tracking-tighter">
                        🥉
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-28 sm:h-36 w-full opacity-20 border border-dashed border-zinc-800 rounded-lg animate-pulse" />
                )}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-6 max-w-sm mx-auto relative z-10">
              <Button
                onClick={() => setShowCongratsPopup(false)}
                className="w-full h-12 bg-white hover:bg-white/90 text-zinc-950 text-[11px] font-black uppercase tracking-widest rounded-md shadow-lg transition-all duration-300"
              >
                Ingresar a la Quiniela
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Custom Delete Confirmation Modal */}
    <AnimatePresence>
      {isDeleteConfirmOpen && participantToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-red-500/40 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl shadow-red-950/20 relative z-50"
          >
            <div className="space-y-3">
              <h3 className="text-lg font-black uppercase tracking-tight text-red-500">¿Eliminar Participante?</h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed">
                Estás a punto de eliminar a <span className="text-foreground font-black">"{participantToDelete.name}"</span>. Esta acción borrará todas sus predicciones y datos definitivamente.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={async () => {
                  const { id, name } = participantToDelete;
                  setIsDeleteConfirmOpen(false);
                  setParticipantToDelete(null);
                  await handleDeleteParticipant(id, name, true);
                }}
                className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
              >
                Sí, Eliminar
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsDeleteConfirmOpen(false);
                  setParticipantToDelete(null);
                }}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none"
              >
                Cancelar
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Custom Delete Admin Confirmation Modal */}
    <AnimatePresence>
      {isDeleteAdminConfirmOpen && adminToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-red-500/40 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl shadow-red-950/20 relative z-50"
          >
            <div className="space-y-3">
              <h3 className="text-lg font-black uppercase tracking-tight text-red-500">¿Revocar permisos de Administrador?</h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed">
                Estás a punto de revocar el acceso de administrador para <span className="text-foreground font-black">"{adminToDelete.email}"</span>.
              </p>
              <p className="text-[10px] text-red-400 uppercase font-black tracking-widest leading-relaxed">
                La solicitud de este usuario pasará automáticamente a estado DENEGADO y perderá todos sus accesos para gestionar quinielas.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={handleConfirmDeleteAdmin}
                className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
              >
                Sí, Revocar Acceso
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsDeleteAdminConfirmOpen(false);
                  setAdminToDelete(null);
                }}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none"
              >
                Cancelar
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Custom Delete League Confirmation Modal */}
    <AnimatePresence>
      {isDeleteLeagueConfirmOpen && leagueToDeleteAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-red-500/40 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl shadow-red-950/20 relative z-50"
          >
            <div className="space-y-3">
              <h3 className="text-lg font-black uppercase tracking-tight text-red-500">¿Eliminar Quiniela?</h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed">
                Estás a punto de eliminar la quiniela <span className="text-foreground font-black">"{leagueToDeleteAdmin.name}"</span> (con código <span className="text-primary font-mono font-bold">{leagueToDeleteAdmin.id}</span>).
              </p>
              <p className="text-[10px] text-red-400 uppercase font-black tracking-widest leading-relaxed">
                Esta acción es irreversible y borrará la quiniela junto con sus clasificaciones por completo del sistema.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={handleConfirmDeleteLeagueAdmin}
                className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
              >
                Sí, Eliminar de raíz
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsDeleteLeagueConfirmOpen(false);
                  setLeagueToDeleteAdmin(null);
                }}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none"
              >
                Cancelar
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Configuración de Cierre Modal */}
    <AnimatePresence>
      {isConfigModalOpen && configModalLeague && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-primary/45 p-6 sm:p-8 max-w-lg w-full rounded-none space-y-6 shadow-2xl relative z-50 overflow-y-auto max-h-[90vh]"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-primary">
                <Settings className="w-5 h-5 shrink-0" />
                <h3 className="text-base sm:text-lg font-black uppercase tracking-tight">Tipo de Cierre de Predicciones</h3>
              </div>
              <p className="text-[11px] text-muted-foreground uppercase font-semibold tracking-widest leading-relaxed">
                Estás configurando los plazos de cierre para la quiniela: <span className="text-foreground font-black">"{configModalLeague.name}"</span>. Por favor escoge la opción de cierre que prefieras.
              </p>
            </div>

            <div className="space-y-4 text-left">
              {/* Opción A card */}
              <div 
                onClick={() => setTempConfigType('A')}
                className={cn(
                  "border-2 p-4 cursor-pointer transition-all rounded-none relative select-none",
                  tempConfigType === 'A' 
                    ? "border-primary bg-primary/5 shadow-[0_0_15px_rgba(13,148,136,0.1)]" 
                    : "border-border hover:border-zinc-700 bg-zinc-900/20"
                )}
              >
                {tempConfigType === 'A' && (
                  <div className="absolute top-3 right-3 bg-primary text-black rounded-full p-0.5">
                    <Check className="w-3.5 h-3.5 font-bold" />
                  </div>
                )}
                <div className="font-black text-xs uppercase tracking-wider text-white mb-1.5 flex items-center gap-1.5">
                  <span className="bg-zinc-800 text-zinc-400 text-[9px] px-1.5 py-0.5 font-sans">A</span>
                  Configuración A (Por Defecto)
                </div>
                <ul className="text-[10px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed space-y-1 list-disc pl-4">
                  <li>Las predicciones cierran de forma independiente por cada jornada.</li>
                  <li>Cada jornada se bloquea individualmente al iniciar el primer partido de dicha jornada.</li>
                  <li>Permite a los usuarios ajustar sus pronósticos de jornadas futuras hasta el último momento.</li>
                </ul>
              </div>

              {/* Opción B card */}
              <div 
                onClick={() => setTempConfigType('B')}
                className={cn(
                  "border-2 p-4 cursor-pointer transition-all rounded-none relative select-none",
                  tempConfigType === 'B' 
                    ? "border-purple-500 bg-purple-500/5 shadow-[0_0_15px_rgba(168,85,247,0.1)]" 
                    : "border-border hover:border-zinc-700 bg-zinc-900/20"
                )}
              >
                {tempConfigType === 'B' && (
                  <div className="absolute top-3 right-3 bg-purple-500 text-white rounded-full p-0.5">
                    <Check className="w-3.5 h-3.5 font-bold" />
                  </div>
                )}
                <div className="font-black text-xs uppercase tracking-wider text-purple-400 mb-1.5 flex items-center gap-1.5">
                  <span className="bg-purple-950/40 text-purple-400 border border-purple-800/30 text-[9px] px-1.5 py-0.5 font-sans">B</span>
                  Configuración B (Cierre Unificado de Grupos)
                </div>
                <ul className="text-[10px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed space-y-1 list-disc pl-4">
                  <li>Las jornadas de la fase de grupos (<span className="text-white">Jornadas 1, 2 y 3</span>) cierran al mismo tiempo.</li>
                  <li>Todas se bloquean juntas tan pronto inicia el primer partido de la <span className="text-white">Jornada 1</span>.</li>
                  <li>Las jornadas de elminación directa (Dieciseisavos en adelante) cierran igual que en la opción A (al inicio del primer partido de cada fase).</li>
                </ul>
              </div>

              {/* Opción C card */}
              <div 
                onClick={() => setTempConfigType('C')}
                className={cn(
                  "border-2 p-4 cursor-pointer transition-all rounded-none relative select-none",
                  tempConfigType === 'C' 
                    ? "border-sky-500 bg-sky-500/5 shadow-[0_0_15px_rgba(14,165,233,0.1)]" 
                    : "border-border hover:border-zinc-700 bg-zinc-900/20"
                )}
              >
                {tempConfigType === 'C' && (
                  <div className="absolute top-3 right-3 bg-sky-500 text-white rounded-full p-0.5">
                    <Check className="w-3.5 h-3.5 font-bold" />
                  </div>
                )}
                <div className="font-black text-xs uppercase tracking-wider text-sky-400 mb-1.5 flex items-center gap-1.5">
                  <span className="bg-sky-950/40 text-sky-400 border border-sky-800/30 text-[9px] px-1.5 py-0.5 font-sans">C</span>
                  Configuración C (Cierre por Partido Exacto)
                </div>
                <ul className="text-[10px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed space-y-1 list-disc pl-4">
                  <li>Las predicciones cierran de forma independiente para cada partido de manera exacta.</li>
                  <li>Cada partido se bloquea justo en su minuto de inicio (kick-off).</li>
                  <li>El cierre de una jornada o de otros partidos no afecta los partidos restantes; puedes pronosticar cada partido hasta su silbatazo inicial.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={handleSaveLeagueConfig}
                disabled={isSavingConfig}
                className="flex-1 h-11 bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md disabled:opacity-50"
              >
                {isSavingConfig ? 'Guardando...' : 'Guardar Configuración'}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsConfigModalOpen(false);
                  setConfigModalLeague(null);
                }}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none"
              >
                Cancelar
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Unsaved Changes Warning Modal */}
    <AnimatePresence>
      {isUnsavedChangesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm" id="modal-unsaved-changes-warning">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-red-500/40 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl shadow-red-950/20 relative z-50"
          >
            <div className="space-y-3">
              <h3 className="text-lg font-black uppercase tracking-tight text-red-500 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-500 animate-pulse" />
                ¿Descartar cambios pendientes?
              </h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed">
                Tienes cambios sin guardar en tu quiniela. Elige "Omitir Cambios" para continuar navegando y descartar los cambios del formulario, o "Seguir Editando" para permanecer en la pantalla.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                variant="outline"
                onClick={handleDiscardAndNavigate}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none"
                id="btn-unsaved-changes-cancel"
              >
                Omitir Cambios
              </Button>
              <Button
                onClick={handleKeepEditing}
                className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
                id="btn-unsaved-changes-save"
              >
                Seguir Editando
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Custom User Settings Delete/Leave League Confirmation Modal */}
    <AnimatePresence>
      {isSettingsDeleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm" id="modal-settings-delete-confirm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-red-500/40 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl shadow-red-950/20 relative z-50"
          >
            <div className="space-y-3">
              <h3 className="text-lg font-black uppercase tracking-tight text-red-500">
                {selectedLeague?.creatorId === user?.uid ? '¿Eliminar Quiniela?' : '¿Salir de la Quiniela?'}
              </h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed">
                {selectedLeague?.creatorId === user?.uid 
                  ? '¿ESTÁS SEGURO? Se borrará permanentemente la quiniela y todo su progreso. Esta acción es irreversible.' 
                  : '¿Seguro que deseas salir de esta quiniela? Ya no podrás ver sus datos a menos que te vuelvas a unir.'}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={async () => {
                  const isCreator = selectedLeague?.creatorId === user?.uid;
                  setIsSettingsDeleteConfirmOpen(false);
                  if (isCreator) {
                    await deleteLeague(selectedLeagueId || '');
                  } else {
                    await leaveLeague(selectedLeagueId || '');
                    setSelectedLeagueId(null);
                  }
                }}
                className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
                id="btn-settings-delete-accept"
              >
                Aceptar
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsSettingsDeleteConfirmOpen(false);
                }}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none"
                id="btn-settings-delete-cancel"
              >
                Cancelar
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Custom Deny/Reject Request Confirmation Modal */}
    <AnimatePresence>
      {isDenyRequestConfirmOpen && requestToDeny && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-red-500/40 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl shadow-red-950/20 relative z-50"
          >
            <div className="space-y-3">
              <h3 className="text-lg font-black uppercase tracking-tight text-red-500">¿Denegar Solicitud de Acceso?</h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed">
                Estás a punto de denegar la solicitud de administrador para <span className="text-foreground font-black">"{requestToDeny.email}"</span>.
              </p>
              <p className="text-[10px] text-red-400 uppercase font-black tracking-widest leading-relaxed">
                El usuario pasará a estado RECHAZADA/DENEGADA y perderá o no tendrá privilegio activo de administrador para crear quinielas.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={async () => {
                  setIsDenyRequestConfirmOpen(false);
                  const req = requestToDeny;
                  setRequestToDeny(null);
                  await handleUpdateUserRequestStatus(req, 'rejected', true);
                }}
                className="flex-1 h-11 bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
              >
                Sí, Denegar
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsDenyRequestConfirmOpen(false);
                  setRequestToDeny(null);
                }}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none"
              >
                Cancelar
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Custom Suspend Request Confirmation Modal */}
    <AnimatePresence>
      {isSuspendConfirmOpen && requestToSuspend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-amber-500/40 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl shadow-amber-950/20 relative z-50"
          >
            <div className="space-y-3">
              <h3 className="text-lg font-black uppercase tracking-tight text-amber-500">¿Suspender Permisos de Administrador?</h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed">
                Estás a punto de suspender y dejar en estado PENDIENTE la solicitud de administrador para <span className="text-foreground font-black">"{requestToSuspend.email}"</span>.
              </p>
              <p className="text-[10px] text-amber-400 uppercase font-black tracking-widest leading-relaxed">
                El usuario perderá sus privilegios activos de administrador hasta que vuelva a ser aprobado de nuevo.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={async () => {
                  setIsSuspendConfirmOpen(false);
                  const req = requestToSuspend;
                  setRequestToSuspend(null);
                  await handleUpdateUserRequestStatus(req, 'pending', true);
                }}
                className="flex-1 h-11 bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
              >
                Sí, Suspender
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsSuspendConfirmOpen(false);
                  setRequestToSuspend(null);
                }}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none"
              >
                Cancelar
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* PIN Verification Modal for Common User Editing */}
    <AnimatePresence>
      {isPinModalOpen && pinModalTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-primary/40 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl relative z-50 text-left"
          >
            <div className="space-y-3">
              <h3 className="text-md sm:text-lg font-black uppercase tracking-tight text-primary flex items-center gap-2">
                <Lock className="w-5 h-5 text-primary shrink-0" /> ACCESO A EDICIÓN DE MARCADORES
              </h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed">
                Para editar los datos de <span className="text-white font-black">"{participants.find(p => p.uid === pinModalTargetId)?.displayName || leaderboard.find(p => p.uid === pinModalTargetId)?.displayName || 'este participante'}"</span>, ingresa la clave de 5 dígitos otorgada por el administrador.
              </p>
              <p className="text-[10px] text-primary/70 uppercase font-black tracking-widest leading-relaxed">
                Solo podrás modificar las jornadas que no hayan sido cerradas oficialmente.
              </p>
            </div>

            <div className="space-y-2">
              <Input
                type="text"
                maxLength={5}
                value={pinInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '');
                  setPinInput(val);
                }}
                placeholder="CLAVE DE 5 DÍGITOS"
                className="w-full text-center tracking-[0.5em] text-lg font-mono font-black h-12 bg-background border-border text-foreground rounded-none uppercase placeholder:tracking-normal placeholder:text-xs"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && pinInput.length === 5) handleVerifyPin();
                }}
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={handleVerifyPin}
                disabled={pinInput.length !== 5}
                className="flex-1 h-11 bg-primary hover:bg-primary/90 text-black text-[10px] font-black uppercase tracking-widest rounded-none shadow-md disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                Verificar Clave
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsPinModalOpen(false);
                  setPinInput('');
                  setPinModalTargetId(null);
                }}
                className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none cursor-pointer"
              >
                Cancelar
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Save Warning Modal for First-time PIN Login */}
    <AnimatePresence>
      {isSaveWarningOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-amber-500/55 p-6 sm:p-8 max-w-md w-full rounded-none space-y-6 shadow-2xl relative z-50 text-left"
          >
            <div className="space-y-3">
              <h3 className="text-md sm:text-lg font-black uppercase tracking-tight text-amber-500 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 animate-pulse" /> ¡INFORMACIÓN IMPORTANTE!
              </h3>
              <p className="text-[11px] text-white uppercase font-black tracking-widest leading-relaxed">
                LOS CAMBIOS <span className="text-amber-400 font-bold">NO SE GUARDAN</span> AUTOMÁTICAMENTE
              </p>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-normal">
                Cada vez que modifiques marcadores o pronósticos rápidos, recuerda presionar el botón <span className="text-white">"GUARDAR"</span>.
              </p>
              <p className="text-[10px] text-primary/70 uppercase font-black tracking-widest leading-relaxed">
                Si sales de la página o cambias de pestaña sin guardar, perderás tus últimos cambios.
              </p>
            </div>

            <div className="pt-2">
              <Button
                onClick={() => {
                  if (activeParticipantId) {
                    localStorage.setItem(`has_seen_save_warn_${activeParticipantId}`, 'true');
                  }
                  setIsSaveWarningOpen(false);
                }}
                className="w-full h-11 bg-amber-500 hover:bg-amber-600 text-black text-[10px] font-black uppercase tracking-widest rounded-none shadow-md cursor-pointer"
              >
                ENTENDIDO, GUARDARÉ MIS CAMBIOS
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Custom Profile Edit Modal */}
    <AnimatePresence>
      {isProfileModalOpen && activeParticipantId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm text-left">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-primary/40 p-6 sm:p-8 max-w-sm w-full rounded-none space-y-6 shadow-2xl relative z-50"
          >
            <div className="space-y-1.5">
              <h3 className="text-md sm:text-lg font-black uppercase tracking-tight text-primary">
                Perfil de {participants.find(p => p.uid === activeParticipantId)?.displayName || 'Participante'}
              </h3>
            </div>

            {/* Display Score breakdown as requested */}
            {(() => {
              const targetId = activeParticipantId;
              const userPreds = participantsPredictions[targetId] || predictions || [];
              const { totalPoints: baseTotal, correctResults, correctWinners, extraPoints } = calculateUserPoints(userPreds, activeLeague?.competition);
              const pData = targetId ? participants.find(pi => pi.uid === targetId) : null;
              const otherPts = (activeLeague?.configType === 'B')
                ? (targetId === activeParticipantId ? localOtherExtraPoints : (pData?.otherExtraPoints || 0))
                : 0;
              const totalPoints = baseTotal + otherPts;
              return (
                <div className="bg-zinc-900 border border-border/40 p-4 space-y-2.5 rounded-none">
                  <h4 className="text-[10px] text-muted-foreground uppercase font-black tracking-widest mb-1">Desglose de Puntos</h4>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[10px] uppercase font-black font-semibold">
                    <div className="flex justify-between border-b border-border/10 pb-1">
                      <span className="text-muted-foreground">TOTALES:</span>
                      <span className="text-lime">{totalPoints} PTS</span>
                    </div>
                    <div className="flex justify-between border-b border-border/10 pb-1">
                      <span className="text-muted-foreground">EXACTOS:</span>
                      <span className="text-foreground">{correctResults}</span>
                    </div>
                    <div className="flex justify-between border-b border-border/10 pb-1">
                      <span className="text-muted-foreground">GANADOR:</span>
                      <span className="text-foreground">{correctWinners}</span>
                    </div>
                    <div className="flex justify-between border-b border-border/10 pb-1">
                      <span className="text-muted-foreground">EXTRAS:</span>
                      <span className="text-foreground">{extraPoints}</span>
                    </div>
                    {activeLeague?.configType === 'B' && (
                      <div className="flex justify-between border-b border-border/10 pb-1 col-span-2">
                        <span className="text-muted-foreground">OTROS PTS EXTRAS:</span>
                        <span className="text-foreground">{otherPts}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Edit inputs for Name and Code */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black text-muted-foreground tracking-widest">Nombre del Participante</label>
                <Input
                  value={modalProfileName}
                  onChange={(e) => {
                    if (e.target.value.length <= 8) {
                      setModalProfileName(e.target.value.toUpperCase());
                    }
                  }}
                  maxLength={8}
                  className="bg-background border-border text-[16px] md:text-xs rounded-none h-10 w-full uppercase font-bold px-3 focus-visible:ring-primary text-foreground"
                  placeholder="NOMBRE"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black text-muted-foreground tracking-widest">Clave de Seguridad (5 dígitos)</label>
                <Input
                  value={modalProfileCode}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    if (val.length <= 5) {
                      setModalProfileCode(val);
                    }
                  }}
                  maxLength={5}
                  className="bg-background border-border text-[16px] md:text-xs rounded-none h-10 w-full uppercase font-bold px-3 font-mono tracking-widest focus-visible:ring-primary text-foreground"
                  placeholder="CLAVE"
                />
              </div>
            </div>

            {/* Actions: Save / Cancel / Delete */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <Button
                  onClick={handleSaveProfileChanges}
                  className="flex-1 h-11 bg-primary hover:bg-primary/95 text-black text-[10px] font-black uppercase tracking-widest rounded-none shadow-md cursor-pointer"
                >
                  Guardar
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setIsProfileModalOpen(false)}
                  className="flex-1 h-11 border-border text-[10px] font-black uppercase tracking-widest hover:bg-white/5 rounded-none cursor-pointer"
                >
                  Cancelar
                </Button>
              </div>

              {/* Delete Option if Admin */}
              {isApprovedAdmin && (
                <div className="pt-2 border-t border-border/10">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const p = participants.find(pi => pi.uid === activeParticipantId);
                      if (p) {
                        setParticipantToDelete({ id: p.uid, name: p.displayName || 'Participante' });
                        setIsDeleteConfirmOpen(true);
                        setIsProfileModalOpen(false);
                      }
                    }}
                    className="w-full h-10 text-[10px] font-black uppercase tracking-widest border-red-500/20 text-red-500 hover:bg-red-500/10 hover:border-red-500 rounded-none shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Eliminar Participante
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Admin Login Wizard Overlay */}
    <AnimatePresence>
      {adminLoginState !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-950 border-2 border-primary/30 p-6 sm:p-8 max-w-xl w-full rounded-none space-y-6 shadow-2xl shadow-red-950/5 relative z-55"
          >
            <button
              onClick={async () => {
                setAdminLoginState(null);
                setPendingApprovalUser(null);
                if (auth.currentUser && !user) {
                  await signOut(auth);
                }
              }}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground hover:scale-110 transition-transform"
            >
              <X className="w-5 h-5" />
            </button>

            {adminLoginState === 'ask' && (
              <div className="space-y-6">
                <div className="space-y-2 text-center">
                  <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-primary">¿Eres Admin o Deseas ser Admin?</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {/* Option A: Ya soy Admin */}
                  <div className="border border-border p-5 flex flex-col justify-between space-y-4 hover:border-primary/40 transition-colors bg-white/5">
                    <div className="space-y-2">
                      <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                        <Check className="w-4 h-4" />
                      </div>
                      <h4 className="text-sm font-black uppercase tracking-wide text-foreground">Ya soy Admin</h4>
                      <p className="text-[10px] text-muted-foreground leading-relaxed">
                        Si ya posees acceso autorizado, inicia sesión directo para gestionar quinielas.
                      </p>
                    </div>
                    <Button
                      onClick={() => handleGoogleLogin('existing_admin')}
                      className="w-full h-11 bg-white hover:bg-white/90 text-black text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
                    >
                      Iniciar Sesión
                    </Button>
                  </div>

                  {/* Option B: Deseo ser Admin */}
                  <div className="border border-border p-5 flex flex-col justify-between space-y-4 hover:border-primary/40 transition-colors bg-white/5">
                    <div className="space-y-2">
                      <div className="w-8 h-8 rounded-full bg-purple/10 border border-purple/20 flex items-center justify-center text-purple">
                        <UserPlus className="w-4 h-4" />
                      </div>
                      <h4 className="text-sm font-black uppercase tracking-wide text-foreground">Deseo ser Admin</h4>
                      <p className="text-[10px] text-muted-foreground leading-relaxed">
                        Si no tienes acceso, conéctate con tu Google email para registrar tu solicitud.
                      </p>
                    </div>
                    <Button
                      onClick={() => handleGoogleLogin('request_admin')}
                      className="w-full h-11 bg-purple hover:bg-purple/90 text-white text-[10px] font-black uppercase tracking-widest rounded-none shadow-md"
                    >
                      Solicitar Acceso
                    </Button>
                  </div>
                </div>

                <div className="pt-2 text-center">
                  <button
                    onClick={() => setAdminLoginState(null)}
                    className="text-[10px] uppercase font-black tracking-widest text-muted-foreground hover:text-foreground underline underline-offset-4"
                  >
                    Volver al Ranking Principal
                  </button>
                </div>
              </div>
            )}

            {adminLoginState === 'authenticating' && (
              <div className="py-12 flex flex-col items-center justify-center space-y-4">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                <p className="text-[11px] uppercase font-black tracking-widest text-muted-foreground">Autenticando con Google...</p>
                <p className="text-[9px] uppercase font-bold text-muted-foreground/60 text-center max-w-xs">Espera un momento mientras validamos tus credenciales en el sistema.</p>
              </div>
            )}

            {adminLoginState === 'not_registered' && (
              <div className="space-y-5 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 text-red-500">
                  <Search className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-red-500">Acceso No Registrado</h3>
                  <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed max-w-md mx-auto">
                    No encontramos una cuenta de administrador registrada bajo el correo: <span className="text-foreground text-xs font-mono font-normal tracking-normal lowercase">{pendingApprovalUser?.email}</span>
                  </p>
                </div>
                <div className="border border-border p-4 bg-white/5 space-y-3">
                  <p className="text-[10px] uppercase font-bold text-muted-foreground leading-normal">
                    ¿Deseas enviar una solicitud de acceso al Súper Administrador con esta cuenta?
                  </p>
                  <Button
                    onClick={async () => {
                      if (pendingApprovalUser && pendingApprovalUser.email) {
                        try {
                          setAdminLoginState('authenticating');
                          await setDoc(doc(db, 'adminRequests', pendingApprovalUser.uid), {
                            uid: pendingApprovalUser.uid,
                            email: pendingApprovalUser.email.toLowerCase(),
                            displayName: pendingApprovalUser.displayName || 'Anónimo',
                            photoURL: pendingApprovalUser.photoURL || '',
                            status: 'pending',
                            notified: false,
                            createdAt: new Date().toISOString()
                          });
                          try {
                            await updateDoc(doc(db, 'users', pendingApprovalUser.uid), {
                              adminRequestStatus: 'pending',
                              adminRole: 'none',
                              isAdmin: false
                            });
                          } catch (e) {
                            // ignore if document doesn't exist yet
                          }
                          setJustRequestedInSession(true);
                          setUser(pendingApprovalUser);
                          setAdminLoginState(null);
                        } catch (e) {
                          console.error(e);
                          const errMsg = e instanceof Error ? e.message : String(e);
                          toast.error(`Error al enviar la solicitud: ${errMsg}`);
                          setAdminLoginState('ask');
                        }
                      }
                    }}
                    className="w-full h-11 bg-purple hover:bg-purple/90 text-white text-[10px] font-black uppercase tracking-widest rounded-none"
                  >
                    Sí, Enviar Solicitud de Acceso
                  </Button>
                </div>
                <div className="flex justify-center gap-3 pt-2">
                  <Button
                    variant="outline"
                    onClick={async () => {
                      setAdminLoginState('ask');
                      setPendingApprovalUser(null);
                      await signOut(auth);
                    }}
                    className="h-10 text-[9px] font-black uppercase tracking-widest rounded-none border-border px-6"
                  >
                    Intentar con otra cuenta
                  </Button>
                </div>
              </div>
            )}

            {adminLoginState === 'pending_status' && (
              <div className="space-y-6 text-center py-4">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 animate-pulse">
                  <FlaskConical className="w-6 h-6 animate-spin" style={{ animationDuration: '3s' }} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-yellow-500">Solicitud en Proceso</h3>
                  <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed max-w-sm mx-auto">
                    Tu solicitud de acceso para el correo electrónico <span className="text-foreground text-xs font-mono font-normal tracking-normal lowercase">{auth.currentUser?.email}</span> está actualmente en revisión por el Súper Administrador.
                  </p>
                </div>
                <div className="bg-white/5 border border-border p-4 text-[10px] uppercase font-bold text-muted-foreground max-w-sm mx-auto leading-relaxed">
                  Recibirás acceso automáticamente en el sistema una vez que sea aprobada. ¡Vuelve a intentarlo pronto!
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    setAdminLoginState(null);
                    setPendingApprovalUser(null);
                    await signOut(auth);
                  }}
                  className="h-11 text-[10px] font-black uppercase tracking-widest rounded-none border-border px-8"
                >
                  Cerrar y Volver
                </Button>
              </div>
            )}

            {adminLoginState === 'pending_status_new' && (
              <div className="space-y-6 text-center py-4">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 border border-primary/20 text-primary">
                  <Check className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-primary">¡Solicitud Enviada con éxito!</h3>
                  <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed max-w-sm mx-auto">
                    Se ha enviado una solicitud de acceso al Súper Administrador para el correo electrónico <span className="text-foreground text-xs font-mono font-normal tracking-normal lowercase font-bold">{auth.currentUser?.email || pendingApprovalUser?.email}</span>.
                  </p>
                </div>
                <div className="bg-white/5 border border-border p-4 text-[10px] uppercase font-bold text-muted-foreground max-w-sm mx-auto leading-relaxed">
                  El Súper Administrador revisará tus antecedentes para aprobar tus permisos de Administrador de Ligas.
                </div>
                <Button
                  onClick={async () => {
                    setAdminLoginState(null);
                    setPendingApprovalUser(null);
                    await signOut(auth);
                  }}
                  className="h-11 text-[10px] font-black uppercase tracking-widest rounded-none bg-primary text-primary-foreground hover:bg-primary/90 px-8"
                >
                  Entendido
                </Button>
              </div>
            )}

            {adminLoginState === 'rejected_status' && (
              <div className="space-y-6 text-center py-4">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 text-red-500">
                  <UserMinus className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-red-500">Solicitud Denegada / Revocada</h3>
                  <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed max-w-sm mx-auto">
                    Lamentablemente, la solicitud de acceso para <span className="text-foreground text-xs font-mono font-normal tracking-normal lowercase">{auth.currentUser?.email}</span> fue rechazada o revocada por el Súper Administrador.
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    setAdminLoginState(null);
                    setPendingApprovalUser(null);
                    await signOut(auth);
                  }}
                  className="h-11 text-[10px] font-black uppercase tracking-widest rounded-none border-border px-8"
                >
                  Volver al Ranking
                </Button>
              </div>
            )}

            {adminLoginState === 'approved_congrats' && (
              <div className="space-y-6 text-center py-4">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-500/10 border-2 border-emerald-500 text-emerald-500 animate-bounce">
                  <Trophy className="w-7 h-7" />
                </div>
                <div className="space-y-2">
                  <span className="text-[10px] bg-emerald-500/10 text-emerald-500 px-3 py-1 font-black uppercase tracking-widest border border-emerald-500/20">Solicitud Aprobada</span>
                  <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white pt-2">¡Felicidades por tu Aprobación!</h3>
                  <p className="text-[11px] text-muted-foreground uppercase font-black tracking-widest leading-relaxed max-w-sm mx-auto">
                    Tu solicitud de acceso para ser Administrador ha sido formalmente aprobada por el Súper Administrador.
                  </p>
                </div>
                <div className="bg-emerald-950/20 border border-emerald-500/25 p-5 text-[11px] uppercase font-black tracking-wider text-emerald-400 max-w-sm mx-auto leading-relaxed">
                  ¡Bienvenido! Ahora tienes permitido ingresar, crear tus propias ligas de quiniela, agregar participantes y actualizar marcadores.
                </div>
                <Button
                  onClick={async () => {
                    const targetUser = pendingApprovalUser || auth.currentUser;
                    if (targetUser) {
                      try {
                        await updateDoc(doc(db, 'adminRequests', targetUser.uid), {
                          notified: true
                        });
                        
                        setUser(targetUser);
                        setAdminLoginState(null);
                        setPendingApprovalUser(null);
                        toast.success('¡Sesión iniciada correctamente como Admin!');
                      } catch (e) {
                        console.error(e);
                        setUser(targetUser);
                        setAdminLoginState(null);
                        setPendingApprovalUser(null);
                      }
                    }
                  }}
                  className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black uppercase tracking-widest rounded-none shadow-lg shadow-emerald-950/20"
                >
                  Ingresar al Panel de Administrador
                </Button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* PGSimple Contact Modal Overlay */}
    <AnimatePresence>
      {isContactModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="w-full max-w-lg bg-slate-900 border border-[#00F5D4]/20 rounded-xl p-6 sm:p-8 shadow-2xl relative overflow-hidden"
          >
            {/* Subtle design accents */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#00F5D4] via-teal-400 to-[#00F5D4] pointer-events-none" />
            <button
              onClick={() => setIsContactModalOpen(false)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-white transition-colors duration-200"
              aria-label="Cerrar modal de contacto"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {!contactSuccess ? (
              <form onSubmit={handleContactSubmit} className="space-y-5">
                <div className="space-y-2">
                  <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white pt-1">
                    Hagamos tu web realidad
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Déjanos tus datos y nos pondremos en contacto.
                  </p>
                </div>

                {contactErrorMsg && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 text-xs font-semibold rounded">
                    ⚠️ {contactErrorMsg}
                  </div>
                )}

                <div className="space-y-4">
                  {/* Nombre */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-slate-300">
                      Nombre Completo <span className="text-[#00F5D4]">*</span>
                    </label>
                    <input
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Ej. Melania González"
                      className="w-full bg-slate-950/60 border border-slate-800 focus:border-[#00F5D4] focus:ring-1 focus:ring-[#00F5D4]/50 text-xs text-white placeholder-slate-600 px-4 py-3 rounded-lg outline-none transition-all duration-300"
                      maxLength={100}
                      required
                    />
                  </div>

                  {/* Correo */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-slate-300">
                      Correo Electrónico <span className="text-[#00F5D4]">*</span>
                    </label>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Ej. correo@ejemplo.com"
                      className="w-full bg-slate-950/60 border border-slate-800 focus:border-[#00F5D4] focus:ring-1 focus:ring-[#00F5D4]/50 text-xs text-white placeholder-slate-600 px-4 py-3 rounded-lg outline-none transition-all duration-300"
                      maxLength={100}
                      required
                    />
                  </div>

                  {/* Teléfono */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-slate-300">
                      Número de Teléfono <span className="text-[#00F5D4]">*</span>
                    </label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="Ej. +56 9 1234 5678"
                      className="w-full bg-slate-950/60 border border-slate-800 focus:border-[#00F5D4] focus:ring-1 focus:ring-[#00F5D4]/50 text-xs text-white placeholder-slate-600 px-4 py-3 rounded-lg outline-none transition-all duration-300"
                      maxLength={30}
                      required
                    />
                  </div>

                  {/* Mensaje */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-slate-300">
                      Mensaje / Comentarios
                    </label>
                    <textarea
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Cuéntanos un poco sobre tu idea de proyecto web..."
                      className="w-full h-24 bg-slate-950/60 border border-slate-800 focus:border-[#00F5D4] focus:ring-1 focus:ring-[#00F5D4]/50 text-xs text-white placeholder-slate-600 px-4 py-3 rounded-lg outline-none transition-all duration-300 resize-none"
                      maxLength={1000}
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsContactModalOpen(false)}
                    className="w-full sm:w-1/3 py-3 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-bold uppercase tracking-wider transition-colors duration-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={contactLoading}
                    className="w-full sm:w-2/3 py-3 rounded-lg bg-[#00F5D4] hover:bg-[#00E0C2] text-zinc-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-[#00F5D4]/10 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
                  >
                    {contactLoading ? (
                      <>
                        <svg className="animate-spin h-4 w-4 text-zinc-950" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12 12z" />
                        </svg>
                        <span>Enviando...</span>
                      </>
                    ) : (
                      <span>Enviar Solicitud</span>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-6 text-center py-6">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#00F5D4]/10 border-2 border-[#00F5D4] text-[#00F5D4]">
                  <svg className="w-8 h-8 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white">
                    ¡Solicitud Recibida!
                  </h3>
                </div>
                <div className="bg-slate-950/40 border border-slate-800 p-4 rounded text-xs text-muted-foreground uppercase tracking-widest font-bold max-w-sm mx-auto">
                  Te contactaremos a la brevedad. ¡Gracias!
                </div>
                <button
                  type="button"
                  onClick={() => setIsContactModalOpen(false)}
                  className="px-8 py-3 bg-[#00F5D4] hover:bg-[#00E0C2] text-zinc-950 text-xs font-black uppercase tracking-widest rounded-lg transition-colors duration-300 cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Popup Modal: Datos Partido / Estadísticas de Partido */}
    <AnimatePresence>
      {selectedMatchDetails && (() => {
        const matchId = selectedMatchDetails.id;
        const homeTeam = currentTeams.find(t => t.id === selectedMatchDetails.homeTeamId);
        const awayTeam = currentTeams.find(t => t.id === selectedMatchDetails.awayTeamId);
        
        // Date parsing:
        const matchDateFormatted = new Date(selectedMatchDetails.date).toLocaleString([], {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        });

        const isMatchLive = !isSimulationMode && (
          ['LIVE', 'IN_PLAY', 'FIRST_HALF', 'SECOND_HALF', 'PAUSE', 'PAUSED'].includes(selectedMatchDetails.status || '') ||
          (new Date(selectedMatchDetails.date) < new Date() && !['FINISHED', 'FT', 'AWARDED'].includes(selectedMatchDetails.status || ''))
        );

        // 100% chart breakdown calculation:
        let homeWinsCount = 0;
        let drawsCount = 0;
        let awayWinsCount = 0;
        let totalValids = 0;
        const scoreFrequency: Record<string, number> = {};

        // Loop over participants:
        const participantRows = participants.map(p => {
          const userPreds = participantsPredictions[p.uid] || [];
          const pred = userPreds.find(pr => pr.matchId === matchId);
          const hasPred = pred && pred.homeScore !== null && pred.homeScore !== undefined && pred.awayScore !== null && pred.awayScore !== undefined;
          
          let predictionString = "—";
          let homeS: number | null = null;
          let awayS: number | null = null;
          let outcome: 'home' | 'draw' | 'away' | 'none' = 'none';

          if (hasPred) {
            homeS = pred.homeScore;
            awayS = pred.awayScore;
            predictionString = `${homeS} - ${awayS}`;
            totalValids++;
            
            if (homeS! > awayS!) {
              homeWinsCount++;
              outcome = 'home';
            } else if (homeS! === awayS!) {
              drawsCount++;
              outcome = 'draw';
            } else {
              awayWinsCount++;
              outcome = 'away';
            }

            const freqKey = `${homeS}-${awayS}`;
            scoreFrequency[freqKey] = (scoreFrequency[freqKey] || 0) + 1;
          }

          return {
            uid: p.uid,
            displayName: p.displayName || "Participante",
            photoURL: p.photoURL,
            hasPrediction: hasPred,
            homeScore: homeS,
            awayScore: awayS,
            predictionString,
            outcome
          };
        });

        const homePercent = totalValids > 0 ? Math.round((homeWinsCount / totalValids) * 100) : 0;
        const drawPercent = totalValids > 0 ? Math.round((drawsCount / totalValids) * 100) : 0;
        const awayPercent = totalValids > 0 ? 100 - homePercent - drawPercent : 0; // ensure total is exactly 100

        // Find most common scorer prediction:
        let mostCommonStr = "Ninguno";
        let maxFreq = 0;
        Object.entries(scoreFrequency).forEach(([scoreKey, count]) => {
          if (count > maxFreq) {
            maxFreq = count;
            const [h, a] = scoreKey.split('-');
            mostCommonStr = `${h} - ${a}`;
          }
        });

        // Check if official score exists:
        const hasOfficialScore = selectedMatchDetails.actualHomeScore !== null && selectedMatchDetails.actualHomeScore !== undefined && selectedMatchDetails.actualAwayScore !== null && selectedMatchDetails.actualAwayScore !== undefined;
        
        // Filter rows by search:
        const filteredParticipantRows = participantRows.filter(row => 
          row.displayName.toLowerCase().includes(matchModalSearch.toLowerCase())
        );

        return (
          <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto w-full">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-none p-4 sm:p-5 shadow-2xl relative flex flex-col mt-0 mb-8"
            >
              {/* Header Close button */}
              <button
                onClick={() => setSelectedMatchDetails(null)}
                className="absolute top-4 right-4 text-muted-foreground hover:text-white transition-colors p-1 cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Title Section */}
              <div className="mb-3 flex justify-center text-center">
                <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-white flex items-center justify-center gap-2">
                  <Trophy className="w-4 h-4 text-[#009deb]" /> Datos Partido
                </h3>
              </div>

              {/* Teams Presentation Row */}
              <div className="bg-zinc-900/60 border border-border/30 p-3 rounded-none mb-3.5">
                <div className="flex items-center justify-between gap-2 max-w-lg mx-auto">
                  {/* Home Team */}
                  <div className="flex flex-col items-center text-center flex-1 gap-2">
                    {homeTeam?.flag?.startsWith('http') ? (
                      <img src={homeTeam.flag} className="w-10 h-10 object-contain" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-3xl">{homeTeam?.flag || "🏳️"}</span>
                    )}
                    <span className="text-xs font-black uppercase text-white truncate max-w-[120px] sm:max-w-none">
                      {getTeamAcronym(homeTeam?.name)}
                    </span>
                  </div>

                  {/* Scoreboard / VS */}
                  <div className="flex flex-col items-center px-4 shrink-0">
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest font-mono text-center mb-1">
                      {matchDateFormatted}
                    </span>
                    <span className={`text-[10px] uppercase tracking-widest font-black font-mono text-center mb-1.5 ${isMatchLive ? "text-lime animate-pulse" : "text-lime/80"}`}>
                      {hasOfficialScore ? "OFICIAL" : (isMatchLive ? "EN VIVO" : "PROGRAMADO")}
                    </span>
                    <div className="bg-zinc-950 border border-zinc-800 px-4 py-2 text-center rounded-sm">
                      <span className="font-mono text-xl sm:text-2xl font-black text-lime leading-none">
                        {hasOfficialScore 
                          ? `${selectedMatchDetails.actualHomeScore} - ${selectedMatchDetails.actualAwayScore}` 
                          : isMatchLive 
                            ? `${selectedMatchDetails.actualHomeScore ?? 0} - ${selectedMatchDetails.actualAwayScore ?? 0}`
                            : "VS"
                        }
                      </span>
                    </div>
                    {maxFreq > 0 && (
                      <span className="text-[10px] font-black text-[#009deb] uppercase tracking-wider font-mono text-center mt-2">
                        Marcador más votado {mostCommonStr}
                      </span>
                    )}
                  </div>

                  {/* Away Team */}
                  <div className="flex flex-col items-center text-center flex-1 gap-2">
                    {awayTeam?.flag?.startsWith('http') ? (
                      <img src={awayTeam.flag} className="w-10 h-10 object-contain" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-3xl">{awayTeam?.flag || "🏳️"}</span>
                    )}
                    <span className="text-xs font-black uppercase text-white truncate max-w-[120px] sm:max-w-none">
                      {getTeamAcronym(awayTeam?.name)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 100% Horizontal Stacked Bar Chart */}
              <div className="mb-4">
                <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-2">
                  Tendencia de Pronósticos del Grupo
                </h4>

                {/* The horizontal bar */}
                <div className="w-full h-6 bg-zinc-900 flex rounded-none overflow-hidden border border-zinc-800 p-[2px]">
                  {homePercent > 0 && (
                    <div 
                      className="bg-emerald-600/90 hover:bg-emerald-600 transition-colors flex items-center justify-center font-black text-[10px] text-white select-none shrink-0"
                      style={{ width: `${homePercent}%` }}
                      title={`Gana ${getTeamAcronym(homeTeam?.name)}: ${homePercent}% (${homeWinsCount})`}
                    >
                      {homePercent >= 10 && `${homePercent}%`}
                    </div>
                  )}
                  {drawPercent > 0 && (
                    <div 
                      className="bg-zinc-600 hover:bg-zinc-500 transition-colors flex items-center justify-center font-black text-[10px] text-zinc-200 select-none shrink-0 border-l border-r border-zinc-950"
                      style={{ width: `${drawPercent}%` }}
                      title={`Empate: ${drawPercent}% (${drawsCount})`}
                    >
                      {drawPercent >= 10 && `${drawPercent}%`}
                    </div>
                  )}
                  {awayPercent > 0 && (
                    <div 
                      className="bg-blue-600/90 hover:bg-blue-600 transition-colors flex items-center justify-center font-black text-[10px] text-white select-none shrink-0"
                      style={{ width: `${awayPercent}%` }}
                      title={`Gana ${getTeamAcronym(awayTeam?.name)}: ${awayPercent}% (${awayWinsCount})`}
                    >
                      {awayPercent >= 10 && `${awayPercent}%`}
                    </div>
                  )}
                  {totalValids === 0 && (
                    <div className="w-full h-full flex items-center justify-center font-bold text-[10px] text-zinc-500 uppercase">
                      Sin pronósticos registrados todavía
                    </div>
                  )}
                </div>

                {/* Legend beneath stacked bar */}
                <div className="grid grid-cols-3 gap-1 pt-2 text-[9px] font-black uppercase tracking-wider font-mono">
                  <div className="flex items-center gap-1.5 text-emerald-500 justify-start">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span className="truncate">{getTeamAcronym(homeTeam?.name)}: {homePercent}% ({homeWinsCount})</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-zinc-400 justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 shrink-0" />
                    <span>Empate: {drawPercent}% ({drawsCount})</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-blue-400 justify-end">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                    <span className="truncate">{getTeamAcronym(awayTeam?.name)}: {awayPercent}% ({awayWinsCount})</span>
                  </div>
                </div>
              </div>


              {/* Table of Participant Predictions */}
              <div className="flex-1 flex flex-col min-h-[250px] max-h-[320px] overflow-hidden border border-zinc-800">
                {/* Table Header divided in three equal columns */}
                <div className="grid grid-cols-3 border-b border-zinc-800 bg-zinc-900/40 py-2 px-3 text-[9px] font-black uppercase tracking-wider font-mono text-zinc-500">
                  <div className="text-left font-bold">Participante</div>
                  <div className="text-center font-bold">Pronóstico</div>
                  <div className="text-right pr-2 font-bold">Puntos</div>
                </div>

                {/* Table list scrolling body */}
                <div className="overflow-y-auto flex-1 bg-zinc-950/40 divide-y divide-zinc-900">
                  {participantRows.length === 0 ? (
                    <div className="text-center py-6 text-[10px] uppercase font-black text-zinc-600 tracking-widest">
                      No se encontraron participantes
                    </div>
                  ) : (
                    participantRows.map((row, idx) => {
                      // Calculate match exact/winner outcome if official score is available or is match live
                      let outcomeBadge = null;
                      if ((hasOfficialScore || isMatchLive) && row.hasPrediction) {
                        const realHome = selectedMatchDetails.actualHomeScore ?? 0;
                        const realAway = selectedMatchDetails.actualAwayScore ?? 0;
                        const isExact = row.homeScore === realHome && row.awayScore === realAway;
                        
                        const isWinnerCorrect = 
                           (row.homeScore! > row.awayScore! && realHome > realAway) || 
                          (row.homeScore! === row.awayScore! && realHome === realAway) || 
                          (row.homeScore! < row.awayScore! && realHome < realAway);
                          
                        if (isExact) {
                          outcomeBadge = (
                            <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-2 py-0.5 rounded-[2px]" title={isMatchLive ? "Provisional: Marcador exacto" : "Marcador exacto"}>
                              +3
                            </span>
                          );
                        } else if (isWinnerCorrect) {
                          outcomeBadge = (
                            <span className="text-[10px] font-black uppercase tracking-widest bg-lime/10 border border-lime/30 text-lime px-2 py-0.5 rounded-[2px]" title={isMatchLive ? "Provisional: Ganador o empate acertado" : "Ganador o empate acertado"}>
                              +1
                            </span>
                          );
                        } else {
                          outcomeBadge = (
                            <span className="text-[10px] font-black uppercase tracking-widest bg-zinc-800 text-zinc-500 px-2 py-0.5 rounded-[2px]">
                              0
                            </span>
                          );
                        }
                      }

                      return (
                        <div key={row.uid} className="grid grid-cols-3 items-center py-2 px-3 hover:bg-zinc-900/60 transition-colors">
                          {/* Col 1: Name info */}
                          <div className="flex items-center gap-2 min-w-0 text-left">
                            <img 
                              src={row.photoURL || getAvatarForUser(row.displayName || 'Anónimo')} 
                              className="w-[24px] h-[24px] rounded-full border border-zinc-800 bg-zinc-900 shrink-0 object-cover" 
                              referrerPolicy="no-referrer" 
                              alt=""
                            />
                            <span className="text-[11px] font-black uppercase text-zinc-200 tracking-wider truncate">
                              {row.displayName}
                            </span>
                          </div>

                          {/* Col 2: Prediction scores - perfectly centered */}
                          <div className="flex justify-center text-center">
                            <span className="text-[10px] font-mono font-black text-white bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 min-w-[55px] text-center rounded-sm">
                              {row.predictionString}
                            </span>
                          </div>

                          {/* Col 3: Points / Outcome Badges */}
                          <div className="flex justify-end pr-2">
                            {outcomeBadge}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>


            </motion.div>
          </div>
        );
      })()}
    </AnimatePresence>

      {/* Footer */}
      <footer className="px-6 lg:px-16 py-12 border-t border-border flex flex-col gap-8">
        {/* Banner PGSimple */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="flex flex-col md:flex-row justify-between items-center gap-6 w-full"
        >
          {/* Left side: pgsimple branding banner card replacing the old text */}
          <div className="w-full md:max-w-md flex items-center justify-start">
            <a 
              href="https://pgsimple.com/" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="w-full hover:opacity-90 transition-opacity"
            >
              <img 
                src="/images/pgsimplebanner.jpeg" 
                alt="pgsimple banner" 
                className="w-full h-auto rounded-xl border border-zinc-800 shadow-[0_4px_30px_rgba(0,0,0,0.4)] object-contain"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.src !== "https://2026quiniela.netlify.app/images/pgsimplebanner.jpeg") {
                    target.src = "https://2026quiniela.netlify.app/images/pgsimplebanner.jpeg";
                  }
                }}
              />
            </a>
          </div>

          {/* Right side: Contact Button */}
          <div className="flex-shrink-0">
            <motion.button
              type="button"
              onClick={() => {
                setContactSuccess(false);
                setContactErrorMsg('');
                setIsContactModalOpen(true);
              }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#00F5D4] hover:bg-[#00E0C2] text-zinc-950 text-[10px] sm:text-[11px] font-black uppercase tracking-widest transition-all duration-300 rounded-md shadow-md shadow-[#00F5D4]/10 border border-[#00F5D4]/20 hover:border-[#00F5D4]/30 group/btn cursor-pointer whitespace-nowrap"
            >
              Contactar
              <svg 
                className="w-3.5 h-3.5 transform transition-transform duration-300 group-hover/btn:translate-x-0.5" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </motion.button>
          </div>
        </motion.div>

        {/* Footer Core Info Row */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-6 text-center md:text-left pt-6 border-t border-border/40 w-full mb-2">
          <div className="flex items-center gap-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest shrink-0 mx-auto md:mx-0">
            © 2026 QuiMela
          </div>
        </div>
      </footer>
    </div>
  );
}
