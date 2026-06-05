import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as Location from 'expo-location';
import { MapView, MapHandle } from './MapView';
import { CITIES, cityByKey, cityForPoint, bboxContains } from './cities';
import { cellOf, cellCenter, cityTargetCount, buildFogGeoJSON, buildVisitedGeoJSON } from './h3utils';
import { loadAllVisited, insertVisited, deleteCity } from './db';
import { VisitedCell, City } from './types';
import { CITY_ZOOM, SIMULATE_POINTS } from './config';

export default function HomeScreen() {
  const mapRef = useRef<MapHandle>(null);
  const [mapReady, setMapReady] = useState(false);
  const [loading, setLoading] = useState(true);

  // Conjunto de celdas visitadas en memoria (la fuente de verdad para pintar).
  const visited = useRef<Map<string, VisitedCell>>(new Map());
  const [version, setVersion] = useState(0); // fuerza recalcular stats al cambiar visited

  const [currentCity, setCurrentCity] = useState<string>('barcelona');
  const [gpsOn, setGpsOn] = useState(false);
  const watchRef = useRef<Location.LocationSubscription | null>(null);

  // --- Carga inicial desde SQLite ---
  useEffect(() => {
    (async () => {
      const rows = await loadAllVisited();
      for (const r of rows) visited.current.set(r.cell, r);
      setLoading(false);
      setVersion((v) => v + 1);
    })();
  }, []);

  // --- Cuando el mapa está listo Y los datos cargados, pintamos y volamos a la ciudad ---
  useEffect(() => {
    if (!mapReady || loading) return;
    pushToMap();
    const c = cityByKey(currentCity);
    mapRef.current?.flyTo(c.center, CITY_ZOOM);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, loading]);

  function pushToMap() {
    const keys = Array.from(visited.current.keys());
    mapRef.current?.setFog(buildFogGeoJSON(keys));
    mapRef.current?.setVisited(buildVisitedGeoJSON(keys));
  }

  // Añade celdas nuevas (dedup), persiste y repinta.
  const addCells = useCallback(async (cells: VisitedCell[]) => {
    const fresh: VisitedCell[] = [];
    for (const c of cells) {
      if (!visited.current.has(c.cell)) {
        visited.current.set(c.cell, c);
        fresh.push(c);
      }
    }
    if (fresh.length === 0) return;
    setVersion((v) => v + 1);
    pushToMap();
    await insertVisited(fresh);
  }, []);

  // --- Estadísticas (derivadas de visited) ---
  const stats = useMemo(() => {
    const perCity: Record<string, number> = {};
    for (const c of CITIES) perCity[c.key] = 0;
    for (const v of visited.current.values()) {
      if (v.city && perCity[v.city] !== undefined) perCity[v.city] += 1;
    }
    const cityPct: Record<string, number> = {};
    let sumPct = 0;
    let visitedCount = 0;
    for (const c of CITIES) {
      const target = cityTargetCount(c) || 1;
      const pct = Math.min(100, Math.round((perCity[c.key] / target) * 100));
      cityPct[c.key] = pct;
      sumPct += pct;
      if (pct > 0) visitedCount += 1;
    }
    const worldPct = Math.round(sumPct / CITIES.length);
    const planet = ((sumPct / (CITIES.length * 100)) * 0.0021).toFixed(4);
    return { cityPct, worldPct, visitedCount, planet, totalCells: visited.current.size };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  // --- Acciones ---
  function selectCity(city: City) {
    setCurrentCity(city.key);
    mapRef.current?.flyTo(city.center, CITY_ZOOM);
  }

  function simulate() {
    const city = cityByKey(currentCity);
    const b = city.bbox;
    // Generamos puntos agrupados hacia el centro para un "paseo" creíble.
    const cx = (b.minLng + b.maxLng) / 2;
    const cy = (b.minLat + b.maxLat) / 2;
    const spreadLng = (b.maxLng - b.minLng) / 2;
    const spreadLat = (b.maxLat - b.minLat) / 2;
    const newCells: VisitedCell[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < SIMULATE_POINTS; i++) {
      // distribución sesgada al centro (suma de dos aleatorios ~ triangular)
      const rLng = (Math.random() + Math.random() - 1) * spreadLng;
      const rLat = (Math.random() + Math.random() - 1) * spreadLat;
      const lng = cx + rLng;
      const lat = cy + rLat;
      const cell = cellOf(lng, lat);
      if (seen.has(cell)) continue;
      seen.add(cell);
      const [clng, clat] = cellCenter(cell);
      newCells.push({ cell, lng: clng, lat: clat, city: cityForPoint(clng, clat) });
    }
    addCells(newCells);
  }

  async function resetCity() {
    const city = cityByKey(currentCity);
    Alert.alert('Reiniciar', `¿Borrar lo explorado en ${city.name}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          for (const [k, v] of visited.current) {
            if (v.city === city.key) visited.current.delete(k);
          }
          setVersion((x) => x + 1);
          pushToMap();
          await deleteCity(city.key);
        },
      },
    ]);
  }

  async function toggleGps() {
    if (gpsOn) {
      watchRef.current?.remove();
      watchRef.current = null;
      setGpsOn(false);
      return;
    }
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso denegado', 'Necesito acceso a la ubicación para desbloquear zonas.');
      return;
    }
    setGpsOn(true);
    const last = await Location.getLastKnownPositionAsync();
    if (last) handlePosition(last.coords.longitude, last.coords.latitude, true);
    watchRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, distanceInterval: 12, timeInterval: 4000 },
      (loc) => handlePosition(loc.coords.longitude, loc.coords.latitude, false)
    );
  }

  function handlePosition(lng: number, lat: number, fly: boolean) {
    mapRef.current?.setMe(lng, lat);
    if (fly) mapRef.current?.flyTo([lng, lat], CITY_ZOOM);
    const cell = cellOf(lng, lat);
    const [clng, clat] = cellCenter(cell);
    addCells([{ cell, lng: clng, lat: clat, city: cityForPoint(clng, clat) }]);
  }

  useEffect(() => () => watchRef.current?.remove(), []);

  const city = cityByKey(currentCity);
  const cityPct = stats.cityPct[currentCity] ?? 0;

  return (
    <View style={styles.root}>
      {/* Cabecera con métricas globales */}
      <View style={styles.header}>
        <Text style={styles.title}>Explorador</Text>
        <View style={styles.metrics}>
          <Metric label="mundo" value={`${stats.worldPct}%`} accent />
          <Metric label="ciudades" value={`${stats.visitedCount}/6`} />
          <Metric label="planeta" value={`${stats.planet}%`} small />
        </View>
      </View>

      {/* Selector de ciudades */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chips}
        contentContainerStyle={styles.chipsInner}
      >
        {CITIES.map((c) => {
          const active = c.key === currentCity;
          return (
            <Pressable key={c.key} onPress={() => selectCity(c)} style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {c.flag} {c.name}
              </Text>
              <Text style={[styles.chipPct, active && styles.chipTextActive]}>{stats.cityPct[c.key] ?? 0}%</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Mapa */}
      <View style={styles.mapWrap}>
        <MapView ref={mapRef} onReady={() => setMapReady(true)} onError={(m) => console.warn('map error', m)} />
        {(loading || !mapReady) && (
          <View style={styles.mapLoading}>
            <ActivityIndicator color="#1D9E75" />
            <Text style={styles.loadingText}>cargando mapa…</Text>
          </View>
        )}
      </View>

      {/* Panel inferior */}
      <View style={styles.panel}>
        <View style={styles.panelTop}>
          <Text style={styles.cityName}>
            {city.flag} {city.name}
          </Text>
          <Text style={styles.cityPctText}>{cityPct}% explorado</Text>
        </View>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${cityPct}%` }]} />
        </View>
        <View style={styles.buttons}>
          <Pressable style={[styles.btn, styles.btnPrimary]} onPress={simulate}>
            <Text style={styles.btnPrimaryText}>Simular paseo</Text>
          </Pressable>
          <Pressable style={[styles.btn, gpsOn && styles.btnOn]} onPress={toggleGps}>
            <Text style={styles.btnText}>{gpsOn ? 'GPS activo' : 'Usar mi ubicación'}</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={resetCity}>
            <Text style={styles.btnText}>Reiniciar</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Metric({ label, value, accent, small }: { label: string; value: string; accent?: boolean; small?: boolean }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, accent && styles.metricAccent, small && styles.metricSmall]}>{value}</Text>
    </View>
  );
}

const BG = '#0a0f1e';
const PANEL = '#121a30';
const ACCENT = '#1D9E75';
const TEXT = '#e8edf7';
const MUTED = '#7e8aa3';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    paddingTop: 56,
    paddingHorizontal: 18,
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  title: { color: TEXT, fontSize: 22, fontWeight: '600' },
  metrics: { flexDirection: 'row', gap: 14 },
  metric: { alignItems: 'flex-end' },
  metricLabel: { color: MUTED, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  metricValue: { color: TEXT, fontSize: 18, fontWeight: '600' },
  metricAccent: { color: ACCENT },
  metricSmall: { fontSize: 13 },

  chips: { maxHeight: 46, flexGrow: 0 },
  chipsInner: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PANEL,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#243049',
  },
  chipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { color: TEXT, fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: '#04130d' },
  chipPct: { color: MUTED, fontSize: 11 },

  mapWrap: { flex: 1, marginTop: 8 },
  mapLoading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BG,
    gap: 10,
  },
  loadingText: { color: MUTED, fontSize: 13 },

  panel: {
    backgroundColor: PANEL,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 28,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  panelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cityName: { color: TEXT, fontSize: 17, fontWeight: '600' },
  cityPctText: { color: ACCENT, fontSize: 14, fontWeight: '600' },
  bar: { height: 7, backgroundColor: '#1f2942', borderRadius: 999, overflow: 'hidden', marginBottom: 14 },
  barFill: { height: '100%', backgroundColor: ACCENT, borderRadius: 999 },

  buttons: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1,
    backgroundColor: '#1c2640',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a3754',
  },
  btnPrimary: { backgroundColor: ACCENT, borderColor: ACCENT },
  btnPrimaryText: { color: '#04130d', fontWeight: '700', fontSize: 13 },
  btnOn: { borderColor: ACCENT },
  btnText: { color: TEXT, fontWeight: '500', fontSize: 13 },
});
