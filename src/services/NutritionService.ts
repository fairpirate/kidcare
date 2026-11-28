import type { ChildProfile } from '../types/domain';

export interface MealOption {
  id: string;
  name: string;
  region: 'tamil_nadu' | 'south_indian' | 'north_indian' | 'general';
  dietaryType: 'vegetarian' | 'non_vegetarian' | 'eggetarian';
  mealTime: 'breakfast' | 'lunch' | 'snack' | 'dinner';
  ingredients: string[];
  ageGroups: Array<'1-2' | '3-5' | '6-8' | '9-10'>;
}

const MEAL_CATALOG: MealOption[] = [
  {
    id: 'meal-idli-sambar',
    name: 'Soft Idli & Mild Vegetable Sambar',
    region: 'tamil_nadu',
    dietaryType: 'vegetarian',
    mealTime: 'breakfast',
    ingredients: ['rice', 'urad dal', 'carrots', 'toor dal'],
    ageGroups: ['1-2', '3-5', '6-8', '9-10'],
  },
  {
    id: 'meal-ragi-porridge',
    name: 'Warm Ragi Malt / Porridge',
    region: 'tamil_nadu',
    dietaryType: 'vegetarian',
    mealTime: 'breakfast',
    ingredients: ['finger millet', 'milk', 'cardamom'],
    ageGroups: ['1-2', '3-5'],
  },
  {
    id: 'meal-ven-pongal',
    name: 'Ghee Ven Pongal with Moong Dal',
    region: 'tamil_nadu',
    dietaryType: 'vegetarian',
    mealTime: 'breakfast',
    ingredients: ['rice', 'moong dal', 'ghee', 'cumin'],
    ageGroups: ['1-2', '3-5', '6-8', '9-10'],
  },
  {
    id: 'meal-curd-rice',
    name: 'Curd Rice with Pomegranate & Cucumber',
    region: 'tamil_nadu',
    dietaryType: 'vegetarian',
    mealTime: 'lunch',
    ingredients: ['rice', 'yogurt', 'pomegranate', 'cucumber'],
    ageGroups: ['1-2', '3-5', '6-8', '9-10'],
  },
  {
    id: 'meal-peanut-chikki',
    name: 'Peanut & Jaggery Bites',
    region: 'general',
    dietaryType: 'vegetarian',
    mealTime: 'snack',
    ingredients: ['peanuts', 'jaggery'],
    ageGroups: ['6-8', '9-10'],
  },
  {
    id: 'meal-egg-dosa',
    name: 'Soft Egg Dosa with Tomato Chutney',
    region: 'tamil_nadu',
    dietaryType: 'eggetarian',
    mealTime: 'dinner',
    ingredients: ['rice', 'urad dal', 'egg', 'tomato'],
    ageGroups: ['3-5', '6-8', '9-10'],
  },
  {
    id: 'meal-dal-khichdi',
    name: 'Moong Dal Vegetable Khichdi',
    region: 'north_indian',
    dietaryType: 'vegetarian',
    mealTime: 'dinner',
    ingredients: ['rice', 'moong dal', 'peas', 'carrot', 'ghee'],
    ageGroups: ['1-2', '3-5', '6-8', '9-10'],
  },
];

export class NutritionService {
  /**
   * Filters out any meal containing the child's known allergens BEFORE displaying.
   */
  getSafeMealSuggestions(child: ChildProfile): MealOption[] {
    const normalizedAllergies = child.allergies.map((a) => a.toLowerCase().trim()).filter(Boolean);

    return MEAL_CATALOG.filter((meal) => {
      if (!meal.ageGroups.includes(child.ageGroup)) return false;

      if (child.foodPreferences.dietaryType === 'vegetarian' && meal.dietaryType !== 'vegetarian') {
        return false;
      }

      const hasAllergen = normalizedAllergies.some((allergen) =>
        meal.ingredients.some((ing) => ing.toLowerCase().includes(allergen)) ||
        meal.name.toLowerCase().includes(allergen)
      );
      return !hasAllergen;
    });
  }
}

export const nutritionService = new NutritionService();
