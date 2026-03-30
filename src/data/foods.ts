// ---------------------------------------------------------------------------
// Banco local de alimentos comuns — valores nutricionais por 100g
// Fonte: TACO (Tabela Brasileira de Composição de Alimentos) + USDA
// ---------------------------------------------------------------------------

export interface LocalFood {
  name: string;        // nome em pt-BR
  nameEn: string;      // nome em inglês (para busca bilíngue)
  kcalPer100g: number;
  category: string;
}

export const LOCAL_FOODS: LocalFood[] = [
  // ── Cereais e Grãos ──
  { name: 'Arroz branco cozido', nameEn: 'White rice cooked', kcalPer100g: 128, category: 'grains' },
  { name: 'Arroz integral cozido', nameEn: 'Brown rice cooked', kcalPer100g: 124, category: 'grains' },
  { name: 'Aveia em flocos', nameEn: 'Rolled oats', kcalPer100g: 394, category: 'grains' },
  { name: 'Farinha de trigo', nameEn: 'Wheat flour', kcalPer100g: 360, category: 'grains' },
  { name: 'Farinha de mandioca', nameEn: 'Cassava flour', kcalPer100g: 361, category: 'grains' },
  { name: 'Farofa pronta', nameEn: 'Toasted cassava flour mix', kcalPer100g: 403, category: 'grains' },
  { name: 'Macarrão cozido', nameEn: 'Cooked pasta', kcalPer100g: 131, category: 'grains' },
  { name: 'Pão francês', nameEn: 'French bread roll', kcalPer100g: 300, category: 'grains' },
  { name: 'Pão de forma', nameEn: 'Sliced bread', kcalPer100g: 253, category: 'grains' },
  { name: 'Pão de forma integral', nameEn: 'Whole wheat bread', kcalPer100g: 246, category: 'grains' },
  { name: 'Pão de queijo', nameEn: 'Cheese bread', kcalPer100g: 363, category: 'grains' },
  { name: 'Tapioca (goma)', nameEn: 'Tapioca starch', kcalPer100g: 346, category: 'grains' },
  { name: 'Cuscuz de milho cozido', nameEn: 'Cooked corn couscous', kcalPer100g: 113, category: 'grains' },
  { name: 'Milho verde cozido', nameEn: 'Cooked sweet corn', kcalPer100g: 96, category: 'grains' },
  { name: 'Granola', nameEn: 'Granola', kcalPer100g: 421, category: 'grains' },
  { name: 'Pipoca (sem óleo)', nameEn: 'Popcorn air-popped', kcalPer100g: 387, category: 'grains' },

  // ── Leguminosas ──
  { name: 'Feijão carioca cozido', nameEn: 'Pinto beans cooked', kcalPer100g: 76, category: 'legumes' },
  { name: 'Feijão preto cozido', nameEn: 'Black beans cooked', kcalPer100g: 77, category: 'legumes' },
  { name: 'Lentilha cozida', nameEn: 'Cooked lentils', kcalPer100g: 93, category: 'legumes' },
  { name: 'Grão-de-bico cozido', nameEn: 'Cooked chickpeas', kcalPer100g: 121, category: 'legumes' },
  { name: 'Ervilha cozida', nameEn: 'Cooked peas', kcalPer100g: 63, category: 'legumes' },
  { name: 'Soja cozida', nameEn: 'Cooked soybeans', kcalPer100g: 151, category: 'legumes' },

  // ── Carnes ──
  { name: 'Frango peito grelhado', nameEn: 'Grilled chicken breast', kcalPer100g: 159, category: 'meat' },
  { name: 'Frango coxa/sobrecoxa assada', nameEn: 'Roasted chicken thigh', kcalPer100g: 210, category: 'meat' },
  { name: 'Carne bovina patinho grelhado', nameEn: 'Grilled lean beef', kcalPer100g: 219, category: 'meat' },
  { name: 'Carne bovina acém cozido', nameEn: 'Braised beef chuck', kcalPer100g: 212, category: 'meat' },
  { name: 'Carne moída refogada', nameEn: 'Sautéed ground beef', kcalPer100g: 232, category: 'meat' },
  { name: 'Picanha grelhada', nameEn: 'Grilled picanha steak', kcalPer100g: 289, category: 'meat' },
  { name: 'Costela bovina assada', nameEn: 'Roasted beef ribs', kcalPer100g: 292, category: 'meat' },
  { name: 'Carne de porco lombo assado', nameEn: 'Roasted pork loin', kcalPer100g: 211, category: 'meat' },
  { name: 'Linguiça calabresa', nameEn: 'Calabresa sausage', kcalPer100g: 293, category: 'meat' },
  { name: 'Linguiça de frango', nameEn: 'Chicken sausage', kcalPer100g: 169, category: 'meat' },
  { name: 'Peru peito assado', nameEn: 'Roasted turkey breast', kcalPer100g: 153, category: 'meat' },

  // ── Peixes e Frutos do Mar ──
  { name: 'Tilápia grelhada', nameEn: 'Grilled tilapia', kcalPer100g: 129, category: 'fish' },
  { name: 'Salmão grelhado', nameEn: 'Grilled salmon', kcalPer100g: 208, category: 'fish' },
  { name: 'Atum em lata (água)', nameEn: 'Canned tuna in water', kcalPer100g: 116, category: 'fish' },
  { name: 'Sardinha em lata', nameEn: 'Canned sardines', kcalPer100g: 208, category: 'fish' },
  { name: 'Camarão cozido', nameEn: 'Cooked shrimp', kcalPer100g: 99, category: 'fish' },

  // ── Ovos e Laticínios ──
  { name: 'Ovo cozido', nameEn: 'Boiled egg', kcalPer100g: 155, category: 'dairy' },
  { name: 'Ovo frito', nameEn: 'Fried egg', kcalPer100g: 196, category: 'dairy' },
  { name: 'Leite integral', nameEn: 'Whole milk', kcalPer100g: 61, category: 'dairy' },
  { name: 'Leite desnatado', nameEn: 'Skim milk', kcalPer100g: 35, category: 'dairy' },
  { name: 'Iogurte natural', nameEn: 'Plain yogurt', kcalPer100g: 51, category: 'dairy' },
  { name: 'Iogurte grego', nameEn: 'Greek yogurt', kcalPer100g: 97, category: 'dairy' },
  { name: 'Queijo mussarela', nameEn: 'Mozzarella cheese', kcalPer100g: 330, category: 'dairy' },
  { name: 'Queijo minas frescal', nameEn: 'Fresh minas cheese', kcalPer100g: 264, category: 'dairy' },
  { name: 'Queijo prato', nameEn: 'Prato cheese', kcalPer100g: 360, category: 'dairy' },
  { name: 'Queijo cottage', nameEn: 'Cottage cheese', kcalPer100g: 98, category: 'dairy' },
  { name: 'Requeijão cremoso', nameEn: 'Cream cheese spread', kcalPer100g: 257, category: 'dairy' },
  { name: 'Cream cheese', nameEn: 'Cream cheese', kcalPer100g: 342, category: 'dairy' },
  { name: 'Manteiga', nameEn: 'Butter', kcalPer100g: 717, category: 'dairy' },
  { name: 'Whey protein (dose 30g)', nameEn: 'Whey protein scoop', kcalPer100g: 375, category: 'dairy' },

  // ── Frutas ──
  { name: 'Banana', nameEn: 'Banana', kcalPer100g: 89, category: 'fruit' },
  { name: 'Maçã', nameEn: 'Apple', kcalPer100g: 56, category: 'fruit' },
  { name: 'Laranja', nameEn: 'Orange', kcalPer100g: 43, category: 'fruit' },
  { name: 'Mamão papaya', nameEn: 'Papaya', kcalPer100g: 40, category: 'fruit' },
  { name: 'Manga', nameEn: 'Mango', kcalPer100g: 64, category: 'fruit' },
  { name: 'Melancia', nameEn: 'Watermelon', kcalPer100g: 30, category: 'fruit' },
  { name: 'Abacaxi', nameEn: 'Pineapple', kcalPer100g: 48, category: 'fruit' },
  { name: 'Morango', nameEn: 'Strawberry', kcalPer100g: 30, category: 'fruit' },
  { name: 'Uva', nameEn: 'Grapes', kcalPer100g: 49, category: 'fruit' },
  { name: 'Abacate', nameEn: 'Avocado', kcalPer100g: 160, category: 'fruit' },
  { name: 'Açaí (polpa pura)', nameEn: 'Açaí pulp', kcalPer100g: 58, category: 'fruit' },

  // ── Verduras e Legumes ──
  { name: 'Alface', nameEn: 'Lettuce', kcalPer100g: 11, category: 'vegetable' },
  { name: 'Tomate', nameEn: 'Tomato', kcalPer100g: 15, category: 'vegetable' },
  { name: 'Cebola', nameEn: 'Onion', kcalPer100g: 39, category: 'vegetable' },
  { name: 'Cenoura crua', nameEn: 'Raw carrot', kcalPer100g: 34, category: 'vegetable' },
  { name: 'Brócolis cozido', nameEn: 'Cooked broccoli', kcalPer100g: 25, category: 'vegetable' },
  { name: 'Batata inglesa cozida', nameEn: 'Boiled potato', kcalPer100g: 52, category: 'vegetable' },
  { name: 'Batata doce cozida', nameEn: 'Cooked sweet potato', kcalPer100g: 77, category: 'vegetable' },
  { name: 'Mandioca cozida', nameEn: 'Cooked cassava', kcalPer100g: 125, category: 'vegetable' },
  { name: 'Abobrinha refogada', nameEn: 'Sautéed zucchini', kcalPer100g: 19, category: 'vegetable' },
  { name: 'Berinjela refogada', nameEn: 'Sautéed eggplant', kcalPer100g: 19, category: 'vegetable' },
  { name: 'Espinafre cozido', nameEn: 'Cooked spinach', kcalPer100g: 22, category: 'vegetable' },
  { name: 'Couve refogada', nameEn: 'Sautéed collard greens', kcalPer100g: 90, category: 'vegetable' },
  { name: 'Pepino', nameEn: 'Cucumber', kcalPer100g: 10, category: 'vegetable' },
  { name: 'Abóbora cozida', nameEn: 'Cooked pumpkin', kcalPer100g: 28, category: 'vegetable' },
  { name: 'Inhame cozido', nameEn: 'Cooked yam', kcalPer100g: 97, category: 'vegetable' },

  // ── Oleaginosas e Sementes ──
  { name: 'Amendoim torrado', nameEn: 'Roasted peanuts', kcalPer100g: 589, category: 'nuts' },
  { name: 'Castanha-do-pará', nameEn: 'Brazil nuts', kcalPer100g: 656, category: 'nuts' },
  { name: 'Castanha de caju', nameEn: 'Cashews', kcalPer100g: 570, category: 'nuts' },
  { name: 'Amêndoas', nameEn: 'Almonds', kcalPer100g: 579, category: 'nuts' },
  { name: 'Nozes', nameEn: 'Walnuts', kcalPer100g: 654, category: 'nuts' },
  { name: 'Pasta de amendoim', nameEn: 'Peanut butter', kcalPer100g: 588, category: 'nuts' },
  { name: 'Semente de chia', nameEn: 'Chia seeds', kcalPer100g: 486, category: 'nuts' },
  { name: 'Semente de linhaça', nameEn: 'Flaxseeds', kcalPer100g: 534, category: 'nuts' },

  // ── Óleos e Gorduras ──
  { name: 'Azeite de oliva', nameEn: 'Olive oil', kcalPer100g: 884, category: 'oils' },
  { name: 'Óleo de coco', nameEn: 'Coconut oil', kcalPer100g: 862, category: 'oils' },
  { name: 'Óleo de soja', nameEn: 'Soybean oil', kcalPer100g: 884, category: 'oils' },

  // ── Doces e Snacks ──
  { name: 'Açúcar refinado', nameEn: 'White sugar', kcalPer100g: 387, category: 'sweets' },
  { name: 'Mel', nameEn: 'Honey', kcalPer100g: 304, category: 'sweets' },
  { name: 'Chocolate ao leite', nameEn: 'Milk chocolate', kcalPer100g: 535, category: 'sweets' },
  { name: 'Chocolate amargo 70%', nameEn: 'Dark chocolate 70%', kcalPer100g: 479, category: 'sweets' },
  { name: 'Brigadeiro', nameEn: 'Brigadeiro', kcalPer100g: 347, category: 'sweets' },
  { name: 'Sorvete de creme', nameEn: 'Vanilla ice cream', kcalPer100g: 207, category: 'sweets' },
  { name: 'Bolo simples', nameEn: 'Plain cake', kcalPer100g: 350, category: 'sweets' },
  // ── Doces Brasileiros Tradicionais ──
  { name: 'Doce de leite', nameEn: 'Dulce de leche', kcalPer100g: 315, category: 'sweets' },
  { name: 'Paçoca', nameEn: 'Peanut candy (paçoca)', kcalPer100g: 475, category: 'sweets' },
  { name: 'Cocada', nameEn: 'Coconut candy', kcalPer100g: 370, category: 'sweets' },
  { name: 'Pé de moleque', nameEn: 'Peanut brittle', kcalPer100g: 430, category: 'sweets' },
  { name: 'Goiabada', nameEn: 'Guava paste', kcalPer100g: 303, category: 'sweets' },
  { name: 'Pudim de leite condensado', nameEn: 'Flan / Caramel custard', kcalPer100g: 240, category: 'sweets' },
  { name: 'Beijinho', nameEn: 'Coconut brigadeiro', kcalPer100g: 345, category: 'sweets' },
  { name: 'Cajuzinho', nameEn: 'Peanut truffle', kcalPer100g: 410, category: 'sweets' },
  { name: 'Bolo de cenoura c/ cobertura', nameEn: 'Carrot cake with chocolate', kcalPer100g: 310, category: 'sweets' },
  { name: 'Bolo de fubá', nameEn: 'Cornmeal cake', kcalPer100g: 280, category: 'sweets' },
  { name: 'Curau de milho', nameEn: 'Sweet corn pudding', kcalPer100g: 155, category: 'sweets' },
  { name: 'Canjica', nameEn: 'Sweet hominy porridge', kcalPer100g: 130, category: 'sweets' },
  { name: 'Pamonha doce', nameEn: 'Sweet corn tamale', kcalPer100g: 195, category: 'sweets' },
  { name: 'Rapadura', nameEn: 'Sugarcane block', kcalPer100g: 370, category: 'sweets' },
  { name: 'Romeu e Julieta (goiabada c/ queijo)', nameEn: 'Guava paste with cheese', kcalPer100g: 330, category: 'sweets' },
  // ── Doces Internacionais / Industrializados ──
  { name: 'Brownie', nameEn: 'Brownie', kcalPer100g: 405, category: 'sweets' },
  { name: 'Cookie de chocolate', nameEn: 'Chocolate chip cookie', kcalPer100g: 488, category: 'sweets' },
  { name: 'Cheesecake', nameEn: 'Cheesecake', kcalPer100g: 321, category: 'sweets' },
  { name: 'Wafer recheado', nameEn: 'Filled wafer', kcalPer100g: 502, category: 'sweets' },
  { name: 'Biscoito recheado', nameEn: 'Sandwich cookie', kcalPer100g: 472, category: 'sweets' },
  { name: 'Mousse de chocolate', nameEn: 'Chocolate mousse', kcalPer100g: 225, category: 'sweets' },
  { name: 'Torta de limão', nameEn: 'Key lime pie', kcalPer100g: 295, category: 'sweets' },
  { name: 'Leite condensado', nameEn: 'Sweetened condensed milk', kcalPer100g: 321, category: 'sweets' },
  { name: 'Creme de avelã (tipo Nutella)', nameEn: 'Hazelnut spread', kcalPer100g: 539, category: 'sweets' },
  { name: 'Barra de chocolate branco', nameEn: 'White chocolate bar', kcalPer100g: 539, category: 'sweets' },
  // ── Padaria e Confeitaria ──
  { name: 'Sonho (doce de padaria)', nameEn: 'Filled doughnut', kcalPer100g: 330, category: 'sweets' },
  { name: 'Churros c/ doce de leite', nameEn: 'Churros with dulce de leche', kcalPer100g: 365, category: 'sweets' },
  { name: 'Croissant de chocolate', nameEn: 'Chocolate croissant', kcalPer100g: 410, category: 'sweets' },
  { name: 'Bomba de chocolate', nameEn: 'Chocolate éclair', kcalPer100g: 262, category: 'sweets' },
  { name: 'Carolina (mini éclair)', nameEn: 'Mini éclair', kcalPer100g: 255, category: 'sweets' },
  // ── Sorvetes e Gelados ──
  { name: 'Sorvete de chocolate', nameEn: 'Chocolate ice cream', kcalPer100g: 216, category: 'sweets' },
  { name: 'Sorvete de morango', nameEn: 'Strawberry ice cream', kcalPer100g: 192, category: 'sweets' },
  { name: 'Picolé de fruta', nameEn: 'Fruit popsicle', kcalPer100g: 90, category: 'sweets' },
  { name: 'Açaí na tigela (com complementos)', nameEn: 'Açaí bowl loaded', kcalPer100g: 250, category: 'sweets' },
  // ── Barras e Snacks Doces ──
  { name: 'Barra de cereal', nameEn: 'Cereal bar', kcalPer100g: 380, category: 'sweets' },
  { name: 'Barra de proteína', nameEn: 'Protein bar', kcalPer100g: 350, category: 'sweets' },

  // ── Bebidas ──
  { name: 'Café sem açúcar', nameEn: 'Black coffee', kcalPer100g: 2, category: 'drinks' },
  { name: 'Suco de laranja natural', nameEn: 'Fresh orange juice', kcalPer100g: 45, category: 'drinks' },
  { name: 'Refrigerante cola', nameEn: 'Cola soda', kcalPer100g: 42, category: 'drinks' },
  { name: 'Água de coco', nameEn: 'Coconut water', kcalPer100g: 19, category: 'drinks' },
  { name: 'Cerveja', nameEn: 'Beer', kcalPer100g: 43, category: 'drinks' },

  // ── Pratos Prontos Comuns ──
  { name: 'Arroz e feijão (porção)', nameEn: 'Rice and beans', kcalPer100g: 105, category: 'meals' },
  { name: 'Estrogonofe de frango', nameEn: 'Chicken stroganoff', kcalPer100g: 153, category: 'meals' },
  { name: 'Feijoada', nameEn: 'Feijoada', kcalPer100g: 138, category: 'meals' },
  { name: 'Marmita fit (frango/batata doce)', nameEn: 'Meal prep chicken/sweet potato', kcalPer100g: 130, category: 'meals' },
  { name: 'Açaí com granola e banana', nameEn: 'Açaí bowl with granola', kcalPer100g: 190, category: 'meals' },
  { name: 'Sanduíche natural de frango', nameEn: 'Chicken sandwich', kcalPer100g: 165, category: 'meals' },
  { name: 'Salada Caesar', nameEn: 'Caesar salad', kcalPer100g: 127, category: 'meals' },
  { name: 'Omelete (2 ovos)', nameEn: 'Omelette', kcalPer100g: 154, category: 'meals' },
  { name: 'Coxinha', nameEn: 'Coxinha', kcalPer100g: 263, category: 'meals' },
  { name: 'Pastel de carne', nameEn: 'Fried meat pastry', kcalPer100g: 280, category: 'meals' },
  { name: 'Hambúrguer artesanal', nameEn: 'Burger', kcalPer100g: 245, category: 'meals' },
  { name: 'Pizza mussarela (fatia)', nameEn: 'Mozzarella pizza slice', kcalPer100g: 266, category: 'meals' },
];
