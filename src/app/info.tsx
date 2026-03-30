import React, { useMemo } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { GradientView } from '../components/GradientView';
import { useAppColors } from '../theme/ThemeContext';
import { ColorScheme, shadows, borderRadius } from '../theme';

interface SectionData {
  icon: string;
  title: string;
  content: string;
}

export default function InfoScreen() {
  const { i18n } = useTranslation();
  const router = useRouter();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);
  const isPt = i18n.language?.startsWith('pt');

  const sections: SectionData[] = isPt ? [
    {
      icon: 'dumbbell',
      title: 'Calorias — Musculação',
      content:
        'Usamos um modelo híbrido MET + Volume para uma estimativa mais realista:\n\n' +
        'Calorias = Base (tempo) + Bônus (volume)\n\n' +
        '1. BASE (componente temporal):\n' +
        'base = (MET × 3.5 × Peso_corporal × Duração) / 200\n\n' +
        'O MET é calculado pela intensidade:\n' +
        '• Leve (carga < 30% do peso corporal) → 3.5 MET\n' +
        '• Moderado (30-70% do peso) → 5.0 MET\n' +
        '• Pesado (> 70% do peso) → 6.0 MET\n\n' +
        '2. BÔNUS DE VOLUME (trabalho mecânico):\n' +
        'volume = Σ (reps × peso_kg) de cada série completada\n' +
        'bônus = volume × 0.015 kcal/kg\n\n' +
        'O fator 0.015 vem da eficiência mecânica muscular (~22%), amplitude de movimento média e custo da fase excêntrica + estabilização.\n\n' +
        'Exemplo: 3 séries × 12 reps × 100 kg (80 kg de peso corporal)\n' +
        '• Base: (6.0 × 3.5 × 80 × 4.6min) / 200 = 39 kcal\n' +
        '• Bônus: 3600 kg × 0.015 = 54 kcal\n' +
        '• Total: ~93 kcal\n\n' +
        'Com "Por lado" ativado, o peso é multiplicado por 2.',
    },
    {
      icon: 'run',
      title: 'Calorias — Cardio',
      content:
        'O cálculo usa tabelas MET específicas para caminhada e corrida, considerando velocidade e inclinação.\n\n' +
        'Caminhada (exemplos):\n' +
        '• 4.8 km/h plano → 3.3 MET\n' +
        '• 5.6 km/h plano → 3.8 MET\n' +
        '• 4.8 km/h 5% inclinação → 5.3 MET\n' +
        '• +0.45 MET por cada 1% de inclinação\n\n' +
        'Corrida (exemplos):\n' +
        '• 8 km/h → 8.3 MET\n' +
        '• 10 km/h → 9.8 MET\n' +
        '• 12 km/h → 11.0 MET\n' +
        '• +0.25 MET por cada 1% de inclinação\n\n' +
        'A mesma fórmula ACSM é aplicada com o MET obtido.',
    },
    {
      icon: 'scale-bathroom',
      title: 'IMC (Índice de Massa Corporal)',
      content:
        'IMC = Peso (kg) / Altura (m)²\n\n' +
        'Classificação:\n' +
        '• Abaixo do peso: < 18.5\n' +
        '• Normal: 18.5 - 24.9\n' +
        '• Sobrepeso: 25.0 - 29.9\n' +
        '• Obesidade: ≥ 30.0\n\n' +
        'Configure sua altura nas Configurações para cálculos mais precisos.',
    },
    {
      icon: 'chart-bar',
      title: 'Volume de Treino',
      content:
        'Volume = Σ (Reps × Peso) para todas as séries completadas.\n\n' +
        'Com "Por lado" ativado (halteres): Peso × 2 no cálculo.\n\n' +
        'O volume é o principal indicador de progressão no treino.',
    },
    {
      icon: 'timer-sand',
      title: 'Isométrico (Prancha, Parede...)',
      content:
        'Exercícios isométricos são aqueles em que você mantém uma posição por tempo, sem repetições dinâmicas (ex: prancha, agachamento na parede).\n\n' +
        'Ao ativar "Isométrico" na execução:\n' +
        '• O campo "Reps" muda para "Segundos"\n' +
        '• O peso corporal é usado automaticamente\n' +
        '• Os campos de carga e máquina são desativados\n\n' +
        'Cálculo de calorias:\n' +
        'Kcal = (3.5 MET × 3.5 × Peso_corporal × Duração_min) / 200\n\n' +
        'O MET 3.5 representa o custo metabólico de contração muscular estática — menor que exercícios dinâmicos porque não há trabalho mecânico de mover peso.\n\n' +
        'Exemplo: Prancha 60s com 80 kg\n' +
        '• Duração: 60s = 1 min\n' +
        '• Kcal = (3.5 × 3.5 × 80 × 1) / 200 = ~5 kcal',
    },
    {
      icon: 'link-variant',
      title: 'Bi-Set / Tri-Set',
      content:
        'Bi-Set: 2 exercícios executados em sequência sem descanso entre eles.\n' +
        'Tri-Set: 3 exercícios em sequência.\n\n' +
        'O descanso acontece apenas entre as rodadas (após completar todos os exercícios do grupo).\n\n' +
        'Exemplo de Bi-Set:\n' +
        'Rodada 1: Exercício A → Exercício B → Descanso\n' +
        'Rodada 2: Exercício A → Exercício B → Descanso\n' +
        'Rodada 3: Exercício A → Exercício B → Fim',
    },
  ] : [
    {
      icon: 'dumbbell',
      title: 'Calories — Strength Training',
      content:
        'We use a hybrid MET + Volume model for a more realistic estimate:\n\n' +
        'Calories = Base (time) + Bonus (volume)\n\n' +
        '1. BASE (time component):\n' +
        'base = (MET × 3.5 × Body_weight × Duration) / 200\n\n' +
        'MET is based on intensity:\n' +
        '• Light (load < 30% body weight) → 3.5 MET\n' +
        '• Moderate (30-70% body weight) → 5.0 MET\n' +
        '• Heavy (> 70% body weight) → 6.0 MET\n\n' +
        '2. VOLUME BONUS (mechanical work):\n' +
        'volume = Σ (reps × weight_kg) for each completed set\n' +
        'bonus = volume × 0.015 kcal/kg\n\n' +
        'The 0.015 factor comes from muscular mechanical efficiency (~22%), average range of motion, and eccentric + stabilization cost.\n\n' +
        'Example: 3 sets × 12 reps × 100 kg (80 kg body weight)\n' +
        '• Base: (6.0 × 3.5 × 80 × 4.6min) / 200 = 39 kcal\n' +
        '• Bonus: 3600 kg × 0.015 = 54 kcal\n' +
        '• Total: ~93 kcal\n\n' +
        'With "Per side" enabled, weight is multiplied by 2.',
    },
    {
      icon: 'run',
      title: 'Calories — Cardio',
      content:
        'Calculation uses MET tables specific to walking and running, considering speed and incline.\n\n' +
        'Walking (examples):\n' +
        '• 4.8 km/h flat → 3.3 MET\n' +
        '• 5.6 km/h flat → 3.8 MET\n' +
        '• 4.8 km/h 5% incline → 5.3 MET\n' +
        '• +0.45 MET per 1% incline\n\n' +
        'Running (examples):\n' +
        '• 8 km/h → 8.3 MET\n' +
        '• 10 km/h → 9.8 MET\n' +
        '• 12 km/h → 11.0 MET\n' +
        '• +0.25 MET per 1% incline\n\n' +
        'The same ACSM formula is applied with the obtained MET.',
    },
    {
      icon: 'scale-bathroom',
      title: 'BMI (Body Mass Index)',
      content:
        'BMI = Weight (kg) / Height (m)²\n\n' +
        'Classification:\n' +
        '• Underweight: < 18.5\n' +
        '• Normal: 18.5 - 24.9\n' +
        '• Overweight: 25.0 - 29.9\n' +
        '• Obese: ≥ 30.0\n\n' +
        'Set your height in Settings for more accurate calculations.',
    },
    {
      icon: 'chart-bar',
      title: 'Training Volume',
      content:
        'Volume = Σ (Reps × Weight) for all completed sets.\n\n' +
        'With "Per side" enabled (dumbbells): Weight × 2 in calculation.\n\n' +
        'Volume is the main indicator of training progression.',
    },
    {
      icon: 'timer-sand',
      title: 'Isometric (Plank, Wall Sit...)',
      content:
        'Isometric exercises are those where you hold a position for time, with no dynamic reps (e.g. plank, wall sit).\n\n' +
        'When you enable "Isometric" during execution:\n' +
        '• The "Reps" field changes to "Seconds"\n' +
        '• Body weight is used automatically\n' +
        '• Load and machine fields are disabled\n\n' +
        'Calorie calculation:\n' +
        'Kcal = (3.5 MET × 3.5 × Body_weight × Duration_min) / 200\n\n' +
        'The 3.5 MET represents the metabolic cost of static muscle contraction — lower than dynamic exercises because there is no mechanical work of moving weight.\n\n' +
        'Example: 60s plank at 80 kg\n' +
        '• Duration: 60s = 1 min\n' +
        '• Kcal = (3.5 × 3.5 × 80 × 1) / 200 = ~5 kcal',
    },
    {
      icon: 'link-variant',
      title: 'Bi-Set / Tri-Set',
      content:
        'Bi-Set: 2 exercises performed in sequence with no rest between them.\n' +
        'Tri-Set: 3 exercises in sequence.\n\n' +
        'Rest only occurs between rounds (after completing all exercises in the group).\n\n' +
        'Bi-Set example:\n' +
        'Round 1: Exercise A → Exercise B → Rest\n' +
        'Round 2: Exercise A → Exercise B → Rest\n' +
        'Round 3: Exercise A → Exercise B → Done',
    },
  ];

  return (
    <View style={styles.container}>
      <GradientView
        colors={[c.primaryDark, c.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <IconButton icon="arrow-left" size={24} iconColor="#FFFFFF" onPress={() => router.back()} />
          <Text style={styles.headerTitle}>{isPt ? 'Como funciona' : 'How it works'}</Text>
          <View style={{ width: 48 }} />
        </View>
      </GradientView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {sections.map((section, idx) => (
          <View key={idx} style={[styles.card, shadows.sm]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name={section.icon as any} size={22} color={c.primary} />
              <Text style={styles.cardTitle}>{section.title}</Text>
            </View>
            <Text style={styles.cardContent}>{section.content}</Text>
          </View>
        ))}
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: { paddingTop: 52, paddingBottom: 20 },
    headerContent: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4,
    },
    headerTitle: { fontWeight: '800', color: '#FFFFFF', fontSize: 20, letterSpacing: 0.3 },
    scrollContent: { padding: 20 },
    card: {
      backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 16, marginBottom: 12,
    },
    cardHeader: {
      flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10,
    },
    cardTitle: { fontSize: 16, fontWeight: '700', color: c.text },
    cardContent: { fontSize: 14, color: c.textSecondary, lineHeight: 22 },
  });
}
