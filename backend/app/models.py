"""Database tables (SQLModel). All demo data is synthetic."""
from datetime import date, datetime
from typing import Optional

from pydantic import NaiveDatetime
from sqlmodel import Field, SQLModel

from .timeutil import utcnow


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(index=True, unique=True)
    password_hash: str
    name: str
    role: str = "customer"  # customer | teammate | admin
    store_id: Optional[int] = Field(default=None, foreign_key="store.id")  # teammates: home store
    synthetic: bool = False  # True for generated analytics households (cannot log in)
    guest: bool = False  # one-click guest session (no password, cleared by the demo reset)
    created_at: NaiveDatetime = Field(default_factory=utcnow)


class Household(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    # head-office analytics: a synthetic sample household stands in for this many households at its store
    weight: float = 1.0
    # Q1 who's at the table
    adults: int = 2
    kids: int = 0
    # Q2 budget
    budget_weekly: float = 120.0
    budget_flex_pct: float = 0.0
    # Q3 price sensitivity: save_max | balanced | quality
    price_sensitivity: str = "balanced"
    # Q4 / Q5 allergies + diets (comma separated codes)
    allergens: str = ""
    diets: str = ""
    # Q6 interests
    cuisines: str = ""
    dislikes: str = ""
    # Q7 kitchen
    max_cook_min: int = 45
    skill: str = "comfortable"  # beginner | comfortable | confident
    # Q8 rhythm
    dinners_per_week: int = 5
    lunch_leftovers: bool = False
    plan_breakfast: bool = False
    plan_lunch: bool = False
    plan_snacks: bool = False
    breakfasts_per_week: int = 7  # how many days each extra meal type is planned for (used when its plan_* is on)
    lunches_per_week: int = 5
    snacks_per_week: int = 7
    # Q9 location
    city_id: Optional[int] = Field(default=None, foreign_key="city.id")
    store_id: Optional[int] = Field(default=None, foreign_key="store.id")
    # Q10 priorities
    prefer_local: bool = False
    prefer_points: bool = False
    reduce_waste: bool = True
    kid_friendly: bool = False
    healthy: bool = False
    pantry: str = ""  # product keys already at home (staples)
    # accessibility
    large_text: bool = False
    print_friendly: bool = False
    completed_onboarding: bool = False

    def allergen_set(self) -> set[str]:
        return {a for a in self.allergens.split(",") if a}

    def diet_set(self) -> set[str]:
        return {d for d in self.diets.split(",") if d}

    def cuisine_set(self) -> set[str]:
        return {c for c in self.cuisines.split(",") if c}

    def pantry_set(self) -> set[str]:
        return {p for p in self.pantry.split(",") if p}

    def dislike_set(self) -> set[str]:
        return {d.strip().lower() for d in self.dislikes.split(",") if d.strip()}


class City(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    province: str
    population: int
    lat: float
    lng: float


class Store(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    banner: str  # Sobeys | Foodland
    name: str
    city_id: int = Field(foreign_key="city.id", index=True)
    lat: float
    lng: float
    hours: str = "7am – 10pm"


class Product(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    key: str = Field(index=True, unique=True)
    name: str
    category: str
    swap_group: str  # products in the same group can substitute for each other
    pack_label: str  # "1 kg", "dozen", "4 x 150 g"
    regular_price: float
    origin: str = "import"  # local_atlantic | canadian | import
    aisle: str = "A1"
    perishable: bool = False
    brand: str = ""  # "Compliments" = Sobeys' own label


class ProductTag(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    product_id: int = Field(foreign_key="product.id", index=True)
    tag_type: str  # allergen | diet
    tag: str  # e.g. peanut, gluten / vegan, vegetarian, halal
    verified: bool = False
    verified_by: Optional[str] = None
    verified_at: Optional[NaiveDatetime] = None


class StoreInventory(SQLModel, table=True):
    """What the store bought vs. what it needs to move: drives the 'store objective' in the planner."""
    id: Optional[int] = Field(default=None, primary_key=True)
    store_id: int = Field(foreign_key="store.id", index=True)
    product_id: int = Field(foreign_key="product.id", index=True)
    on_hand: int = 40
    expected_weekly_sales: int = 40
    push_weight: float = 0.0  # 0..1 admin/teammate "help us move this" weight
    in_stock: bool = True


class Deal(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    product_id: int = Field(foreign_key="product.id", index=True)
    store_id: Optional[int] = Field(default=None, foreign_key="store.id")  # None = banner-wide
    banner: Optional[str] = None
    type: str = "flyer"  # flyer | scene_plus | markdown
    deal_price: float
    scene_points: int = 0
    starts_at: NaiveDatetime
    ends_at: NaiveDatetime
    qty_available: Optional[int] = None
    created_by: Optional[str] = None


class Recipe(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    key: str = Field(index=True, unique=True)
    title: str
    cuisine: str
    protein: str
    cook_min: int
    difficulty: str = "easy"
    kid_friendly: bool = False
    healthy: bool = False
    steps: str = ""  # newline separated
    staples: str = "salt, pepper, oil"
    meal: str = "dinner"  # dinner | breakfast | lunch | snack


class RecipeIngredient(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    recipe_id: int = Field(foreign_key="recipe.id", index=True)
    product_id: int = Field(foreign_key="product.id")
    packs: float  # fraction of the product's pack used for 4 servings
    note: str = ""


class MealPlan(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    household_id: int = Field(foreign_key="household.id", index=True)
    store_id: int = Field(foreign_key="store.id")
    week_start: date
    total_cost: float = 0
    regular_cost: float = 0
    est_points: int = 0
    budget: float = 0
    over_budget: bool = False
    ai_summary: Optional[str] = None
    summary_source: Optional[str] = None  # ai | template
    created_at: NaiveDatetime = Field(default_factory=utcnow)
    current: bool = True


class MealPlanItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    plan_id: int = Field(foreign_key="mealplan.id", index=True)
    day: int  # 0 = Monday (first day covered, for breakfast/lunch/snack rotations)
    slot: str = "dinner"  # dinner | breakfast | lunch | snack
    covers: str = ""  # comma-separated days a breakfast/lunch/snack recipe is used on
    recipe_id: int = Field(foreign_key="recipe.id")
    locked: bool = False
    cost: float = 0
    reasons: str = "[]"  # json list
    lines: str = "[]"  # json: [{pid, packs, from_pid, why}] + pantry entries {pid, pantry: true}


class ShoppingListItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    plan_id: int = Field(foreign_key="mealplan.id", index=True)
    product_id: int = Field(foreign_key="product.id")
    packs: int = 1
    unit_price: float = 0
    regular_price: float = 0
    deal_id: Optional[int] = None
    deal_type: Optional[str] = None
    checked: bool = False
    swapped_from: Optional[int] = None


class MissingReport(SQLModel, table=True):
    """Anonymous shopper 'shelf is empty' signal (Restock Pulse). No user id stored."""
    id: Optional[int] = Field(default=None, primary_key=True)
    store_id: int = Field(foreign_key="store.id", index=True)
    product_id: int = Field(foreign_key="product.id")
    reported_at: NaiveDatetime = Field(default_factory=utcnow)
    resolved: bool = False
    resolution: Optional[str] = None  # restocked | out


class RecipeFeedback(SQLModel, table=True):
    """A household's thumbs up/down on a recipe; 'never' removes it from future plans."""
    id: Optional[int] = Field(default=None, primary_key=True)
    household_id: int = Field(foreign_key="household.id", index=True)
    recipe_id: int = Field(foreign_key="recipe.id")
    vote: int = 0  # +1 liked, -1 disliked
    never: bool = False
    created_at: NaiveDatetime = Field(default_factory=utcnow)
