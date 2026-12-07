insert into public.fragrances (
  slug,
  house,
  name,
  concentration,
  family,
  temp_low_f,
  temp_high_f,
  day_fit,
  night_fit
)
values
  ('dolce-gabbana-the-one', 'Dolce & Gabbana', 'The One', 'edp', 'amber', 35, 68, 5, 10),
  ('armani-stronger-with-you-intensely', 'Emporio Armani', 'Stronger With You Intensely', 'edp', 'gourmand', 24, 58, 4, 10),
  ('french-avenue-liquid-brun', 'French Avenue', 'Liquid Brun', 'edp', 'gourmand', 26, 60, 4, 10),
  ('rasasi-hawas-ice', 'Rasasi', 'Hawas Ice', 'edp', 'aquatic', 62, 96, 10, 7),
  ('prada-lhomme', 'Prada', 'L''Homme', 'edt', 'floral', 52, 82, 10, 5),
  ('ysl-y-edp-intense', 'Yves Saint Laurent', 'Y Eau de Parfum Intense', 'edp', 'aromatic', 48, 80, 9, 8),
  ('al-haramain-leather-oudh', 'Al Haramain', 'Leather Oudh', 'edp', 'leather', 28, 60, 4, 10),
  ('calvin-klein-obsession', 'Calvin Klein', 'Obsession', 'edp', 'amber', 32, 62, 5, 9),
  ('valentino-uomo-born-in-roma-green-stravaganza', 'Valentino', 'Uomo Born in Roma Green Stravaganza', 'edt', 'woody', 54, 84, 9, 7),
  ('calvin-klein-eternity-for-men', 'Calvin Klein', 'Eternity for Men', 'edt', 'aromatic', 56, 86, 10, 5),
  ('burberry-mr-burberry', 'Burberry', 'Mr. Burberry', 'edp', 'woody', 42, 72, 7, 8),
  ('paco-rabanne-1-million-cologne', 'Paco Rabanne', '1 Million Cologne', 'edt', 'citrus', 58, 88, 9, 7),
  ('lattafa-asad', 'Lattafa', 'Asad', 'edp', 'amber', 28, 62, 4, 10),
  ('afnan-9pm', 'Afnan', '9PM', 'edp', 'gourmand', 32, 64, 4, 10),
  ('pdm-althair', 'Parfums de Marly', 'Althair', 'edp', 'gourmand', 26, 60, 4, 10),
  ('paco-rabanne-invictus-victory', 'Paco Rabanne', 'Invictus Victory', 'edp', 'gourmand', 28, 62, 4, 10),
  ('dior-sauvage-elixir', 'Dior', 'Sauvage Elixir', 'parfum', 'amber', 28, 60, 4, 10),
  ('dior-sauvage-edp', 'Dior', 'Sauvage', 'edp', 'aromatic', 45, 78, 8, 9),
  ('versace-dylan-blue', 'Versace', 'Dylan Blue', 'edt', 'aromatic', 52, 84, 9, 8),
  ('chanel-bleu-de-chanel-edp', 'Chanel', 'Bleu de Chanel', 'edp', 'woody', 48, 80, 9, 8),
  ('versace-pour-homme', 'Versace', 'Pour Homme', 'edt', 'citrus', 68, 100, 10, 4),
  ('rasasi-hawas-fire', 'Rasasi', 'Hawas Fire', 'edp', 'aquatic', 54, 86, 8, 9),
  ('prada-luna-rossa-black', 'Prada', 'Luna Rossa Black', 'edp', 'floral', 34, 66, 5, 10),
  ('tom-ford-ombre-leather', 'Tom Ford', 'Ombre Leather', 'edp', 'leather', 28, 62, 5, 10)
on conflict (slug) do nothing;

with raw_notes(slug, layer, note_name) as (
  values
    -- Dolce & Gabbana The One
    ('dolce-gabbana-the-one', 'top', 'Grapefruit'),
    ('dolce-gabbana-the-one', 'top', 'Coriander'),
    ('dolce-gabbana-the-one', 'top', 'Basil'),
    ('dolce-gabbana-the-one', 'heart', 'Cardamom'),
    ('dolce-gabbana-the-one', 'heart', 'Ginger'),
    ('dolce-gabbana-the-one', 'heart', 'Orange Blossom'),
    ('dolce-gabbana-the-one', 'base', 'Amber'),
    ('dolce-gabbana-the-one', 'base', 'Tobacco'),
    ('dolce-gabbana-the-one', 'base', 'Cedar'),

    -- Emporio Armani Stronger With You Intensely
    ('armani-stronger-with-you-intensely', 'top', 'Pink Pepper'),
    ('armani-stronger-with-you-intensely', 'top', 'Juniper'),
    ('armani-stronger-with-you-intensely', 'heart', 'Cinnamon'),
    ('armani-stronger-with-you-intensely', 'heart', 'Lavender'),
    ('armani-stronger-with-you-intensely', 'heart', 'Toffee'),
    ('armani-stronger-with-you-intensely', 'base', 'Vanilla'),
    ('armani-stronger-with-you-intensely', 'base', 'Tonka Bean'),
    ('armani-stronger-with-you-intensely', 'base', 'Amber'),

    -- French Avenue Liquid Brun
    ('french-avenue-liquid-brun', 'top', 'Cinnamon'),
    ('french-avenue-liquid-brun', 'top', 'Cardamom'),
    ('french-avenue-liquid-brun', 'top', 'Bergamot'),
    ('french-avenue-liquid-brun', 'top', 'Orange Blossom'),
    ('french-avenue-liquid-brun', 'heart', 'Vanilla'),
    ('french-avenue-liquid-brun', 'heart', 'Elemi'),
    ('french-avenue-liquid-brun', 'base', 'Praline'),
    ('french-avenue-liquid-brun', 'base', 'Ambroxan'),
    ('french-avenue-liquid-brun', 'base', 'Guaiac Wood'),
    ('french-avenue-liquid-brun', 'base', 'Musk'),

    -- Rasasi Hawas Ice
    ('rasasi-hawas-ice', 'top', 'Apple'),
    ('rasasi-hawas-ice', 'top', 'Lemon'),
    ('rasasi-hawas-ice', 'top', 'Bergamot'),
    ('rasasi-hawas-ice', 'heart', 'Plum'),
    ('rasasi-hawas-ice', 'heart', 'Orange Blossom'),
    ('rasasi-hawas-ice', 'heart', 'Cardamom'),
    ('rasasi-hawas-ice', 'base', 'Musk'),
    ('rasasi-hawas-ice', 'base', 'Amber'),
    ('rasasi-hawas-ice', 'base', 'Oakmoss'),

    -- Prada L'Homme
    ('prada-lhomme', 'top', 'Neroli'),
    ('prada-lhomme', 'top', 'Black Pepper'),
    ('prada-lhomme', 'top', 'Cardamom'),
    ('prada-lhomme', 'heart', 'Iris'),
    ('prada-lhomme', 'heart', 'Violet'),
    ('prada-lhomme', 'heart', 'Amber'),
    ('prada-lhomme', 'base', 'Cedar'),
    ('prada-lhomme', 'base', 'Sandalwood'),
    ('prada-lhomme', 'base', 'Patchouli'),

    -- Yves Saint Laurent Y Eau de Parfum Intense
    ('ysl-y-edp-intense', 'top', 'Bergamot'),
    ('ysl-y-edp-intense', 'top', 'Ginger'),
    ('ysl-y-edp-intense', 'top', 'Juniper'),
    ('ysl-y-edp-intense', 'heart', 'Lavender'),
    ('ysl-y-edp-intense', 'heart', 'Sage'),
    ('ysl-y-edp-intense', 'heart', 'Geranium'),
    ('ysl-y-edp-intense', 'base', 'Cedar'),
    ('ysl-y-edp-intense', 'base', 'Patchouli'),
    ('ysl-y-edp-intense', 'base', 'Vetiver'),

    -- Al Haramain Leather Oudh
    ('al-haramain-leather-oudh', 'top', 'Cardamom'),
    ('al-haramain-leather-oudh', 'top', 'Raspberry'),
    ('al-haramain-leather-oudh', 'heart', 'Leather'),
    ('al-haramain-leather-oudh', 'heart', 'Oud'),
    ('al-haramain-leather-oudh', 'heart', 'Jasmine'),
    ('al-haramain-leather-oudh', 'base', 'Amber'),
    ('al-haramain-leather-oudh', 'base', 'Patchouli'),
    ('al-haramain-leather-oudh', 'base', 'Oakmoss'),

    -- Calvin Klein Obsession
    ('calvin-klein-obsession', 'top', 'Bergamot'),
    ('calvin-klein-obsession', 'top', 'Mandarin'),
    ('calvin-klein-obsession', 'top', 'Lavender'),
    ('calvin-klein-obsession', 'heart', 'Cinnamon'),
    ('calvin-klein-obsession', 'heart', 'Coriander'),
    ('calvin-klein-obsession', 'heart', 'Myrrh'),
    ('calvin-klein-obsession', 'heart', 'Sage'),
    ('calvin-klein-obsession', 'base', 'Amber'),
    ('calvin-klein-obsession', 'base', 'Vanilla'),
    ('calvin-klein-obsession', 'base', 'Sandalwood'),
    ('calvin-klein-obsession', 'base', 'Vetiver'),

    -- Valentino Uomo Born in Roma Green Stravaganza
    ('valentino-uomo-born-in-roma-green-stravaganza', 'top', 'Bergamot'),
    ('valentino-uomo-born-in-roma-green-stravaganza', 'heart', 'Coffee'),
    ('valentino-uomo-born-in-roma-green-stravaganza', 'base', 'Vetiver'),
    ('valentino-uomo-born-in-roma-green-stravaganza', 'base', 'Cedar'),

    -- Calvin Klein Eternity for Men
    ('calvin-klein-eternity-for-men', 'top', 'Lavender'),
    ('calvin-klein-eternity-for-men', 'top', 'Lemon'),
    ('calvin-klein-eternity-for-men', 'top', 'Bergamot'),
    ('calvin-klein-eternity-for-men', 'heart', 'Sage'),
    ('calvin-klein-eternity-for-men', 'heart', 'Juniper'),
    ('calvin-klein-eternity-for-men', 'heart', 'Basil'),
    ('calvin-klein-eternity-for-men', 'heart', 'Jasmine'),
    ('calvin-klein-eternity-for-men', 'base', 'Sandalwood'),
    ('calvin-klein-eternity-for-men', 'base', 'Vetiver'),
    ('calvin-klein-eternity-for-men', 'base', 'Amber'),
    ('calvin-klein-eternity-for-men', 'base', 'Musk'),

    -- Burberry Mr. Burberry
    ('burberry-mr-burberry', 'top', 'Grapefruit'),
    ('burberry-mr-burberry', 'top', 'Cardamom'),
    ('burberry-mr-burberry', 'top', 'Mint'),
    ('burberry-mr-burberry', 'heart', 'Lavender'),
    ('burberry-mr-burberry', 'heart', 'Cedar'),
    ('burberry-mr-burberry', 'heart', 'Nutmeg'),
    ('burberry-mr-burberry', 'base', 'Sandalwood'),
    ('burberry-mr-burberry', 'base', 'Vetiver'),
    ('burberry-mr-burberry', 'base', 'Patchouli'),
    ('burberry-mr-burberry', 'base', 'Amber'),

    -- Paco Rabanne 1 Million Cologne
    ('paco-rabanne-1-million-cologne', 'top', 'Mandarin'),
    ('paco-rabanne-1-million-cologne', 'top', 'Sea Notes'),
    ('paco-rabanne-1-million-cologne', 'top', 'Cardamom'),
    ('paco-rabanne-1-million-cologne', 'heart', 'Rose'),
    ('paco-rabanne-1-million-cologne', 'heart', 'Juniper'),
    ('paco-rabanne-1-million-cologne', 'base', 'Tonka Bean'),
    ('paco-rabanne-1-million-cologne', 'base', 'Patchouli'),
    ('paco-rabanne-1-million-cologne', 'base', 'Leather'),

    -- Lattafa Asad
    ('lattafa-asad', 'top', 'Black Pepper'),
    ('lattafa-asad', 'top', 'Pineapple'),
    ('lattafa-asad', 'top', 'Nutmeg'),
    ('lattafa-asad', 'heart', 'Lavender'),
    ('lattafa-asad', 'heart', 'Cardamom'),
    ('lattafa-asad', 'heart', 'Patchouli'),
    ('lattafa-asad', 'base', 'Amber'),
    ('lattafa-asad', 'base', 'Vanilla'),
    ('lattafa-asad', 'base', 'Tobacco'),
    ('lattafa-asad', 'base', 'Sandalwood'),

    -- Afnan 9PM
    ('afnan-9pm', 'top', 'Apple'),
    ('afnan-9pm', 'top', 'Cinnamon'),
    ('afnan-9pm', 'top', 'Lavender'),
    ('afnan-9pm', 'top', 'Bergamot'),
    ('afnan-9pm', 'heart', 'Orange Blossom'),
    ('afnan-9pm', 'heart', 'Mint'),
    ('afnan-9pm', 'base', 'Vanilla'),
    ('afnan-9pm', 'base', 'Tonka Bean'),
    ('afnan-9pm', 'base', 'Amber'),
    ('afnan-9pm', 'base', 'Patchouli'),

    -- Parfums de Marly Althair
    ('pdm-althair', 'top', 'Cinnamon'),
    ('pdm-althair', 'top', 'Cardamom'),
    ('pdm-althair', 'top', 'Bergamot'),
    ('pdm-althair', 'top', 'Orange Blossom'),
    ('pdm-althair', 'heart', 'Vanilla'),
    ('pdm-althair', 'heart', 'Elemi'),
    ('pdm-althair', 'base', 'Praline'),
    ('pdm-althair', 'base', 'Ambroxan'),
    ('pdm-althair', 'base', 'Guaiac Wood'),
    ('pdm-althair', 'base', 'Musk'),

    -- Paco Rabanne Invictus Victory
    ('paco-rabanne-invictus-victory', 'top', 'Pink Pepper'),
    ('paco-rabanne-invictus-victory', 'top', 'Lemon'),
    ('paco-rabanne-invictus-victory', 'heart', 'Lavender'),
    ('paco-rabanne-invictus-victory', 'heart', 'Incense'),
    ('paco-rabanne-invictus-victory', 'base', 'Vanilla'),
    ('paco-rabanne-invictus-victory', 'base', 'Tonka Bean'),
    ('paco-rabanne-invictus-victory', 'base', 'Amber'),

    -- Dior Sauvage Elixir
    ('dior-sauvage-elixir', 'top', 'Black Pepper'),
    ('dior-sauvage-elixir', 'top', 'Nutmeg'),
    ('dior-sauvage-elixir', 'top', 'Cardamom'),
    ('dior-sauvage-elixir', 'top', 'Grapefruit'),
    ('dior-sauvage-elixir', 'heart', 'Lavender'),
    ('dior-sauvage-elixir', 'heart', 'Cinnamon'),
    ('dior-sauvage-elixir', 'base', 'Amber'),
    ('dior-sauvage-elixir', 'base', 'Vanilla'),
    ('dior-sauvage-elixir', 'base', 'Sandalwood'),
    ('dior-sauvage-elixir', 'base', 'Patchouli'),

    -- Dior Sauvage EDP
    ('dior-sauvage-edp', 'top', 'Bergamot'),
    ('dior-sauvage-edp', 'top', 'Black Pepper'),
    ('dior-sauvage-edp', 'heart', 'Lavender'),
    ('dior-sauvage-edp', 'heart', 'Nutmeg'),
    ('dior-sauvage-edp', 'base', 'Ambroxan'),
    ('dior-sauvage-edp', 'base', 'Vanilla'),
    ('dior-sauvage-edp', 'base', 'Cedar'),

    -- Versace Dylan Blue
    ('versace-dylan-blue', 'top', 'Bergamot'),
    ('versace-dylan-blue', 'top', 'Grapefruit'),
    ('versace-dylan-blue', 'top', 'Sea Notes'),
    ('versace-dylan-blue', 'heart', 'Violet'),
    ('versace-dylan-blue', 'heart', 'Black Pepper'),
    ('versace-dylan-blue', 'heart', 'Patchouli'),
    ('versace-dylan-blue', 'base', 'Ambroxan'),
    ('versace-dylan-blue', 'base', 'Incense'),
    ('versace-dylan-blue', 'base', 'Tonka Bean'),
    ('versace-dylan-blue', 'base', 'Musk'),

    -- Chanel Bleu de Chanel EDP
    ('chanel-bleu-de-chanel-edp', 'top', 'Grapefruit'),
    ('chanel-bleu-de-chanel-edp', 'top', 'Bergamot'),
    ('chanel-bleu-de-chanel-edp', 'top', 'Mint'),
    ('chanel-bleu-de-chanel-edp', 'heart', 'Ginger'),
    ('chanel-bleu-de-chanel-edp', 'heart', 'Nutmeg'),
    ('chanel-bleu-de-chanel-edp', 'heart', 'Jasmine'),
    ('chanel-bleu-de-chanel-edp', 'base', 'Incense'),
    ('chanel-bleu-de-chanel-edp', 'base', 'Sandalwood'),
    ('chanel-bleu-de-chanel-edp', 'base', 'Cedar'),
    ('chanel-bleu-de-chanel-edp', 'base', 'Ambroxan'),

    -- Versace Pour Homme
    ('versace-pour-homme', 'top', 'Lemon'),
    ('versace-pour-homme', 'top', 'Neroli'),
    ('versace-pour-homme', 'top', 'Bergamot'),
    ('versace-pour-homme', 'heart', 'Sage'),
    ('versace-pour-homme', 'heart', 'Cedar'),
    ('versace-pour-homme', 'heart', 'Geranium'),
    ('versace-pour-homme', 'base', 'Musk'),
    ('versace-pour-homme', 'base', 'Tonka Bean'),
    ('versace-pour-homme', 'base', 'Amber'),

    -- Rasasi Hawas Fire
    ('rasasi-hawas-fire', 'top', 'Bergamot'),
    ('rasasi-hawas-fire', 'top', 'Sage'),
    ('rasasi-hawas-fire', 'top', 'Apple'),
    ('rasasi-hawas-fire', 'heart', 'Orange Blossom'),
    ('rasasi-hawas-fire', 'heart', 'Jasmine'),
    ('rasasi-hawas-fire', 'heart', 'Cardamom'),
    ('rasasi-hawas-fire', 'base', 'Amber'),
    ('rasasi-hawas-fire', 'base', 'Musk'),
    ('rasasi-hawas-fire', 'base', 'Oakmoss'),

    -- Prada Luna Rossa Black
    ('prada-luna-rossa-black', 'top', 'Bergamot'),
    ('prada-luna-rossa-black', 'heart', 'Iris'),
    ('prada-luna-rossa-black', 'heart', 'Angelica'),
    ('prada-luna-rossa-black', 'heart', 'Patchouli'),
    ('prada-luna-rossa-black', 'base', 'Amber'),
    ('prada-luna-rossa-black', 'base', 'Tonka Bean'),
    ('prada-luna-rossa-black', 'base', 'Musk'),

    -- Tom Ford Ombre Leather
    ('tom-ford-ombre-leather', 'top', 'Cardamom'),
    ('tom-ford-ombre-leather', 'heart', 'Leather'),
    ('tom-ford-ombre-leather', 'heart', 'Jasmine'),
    ('tom-ford-ombre-leather', 'base', 'Amber'),
    ('tom-ford-ombre-leather', 'base', 'Oakmoss'),
    ('tom-ford-ombre-leather', 'base', 'Patchouli')
),
inserted_notes as (
  insert into public.notes (name)
  select distinct note_name
  from raw_notes
  on conflict (name) do nothing
  returning id, name
),
all_notes as (
  select id, name from inserted_notes
  union
  select id, name from public.notes
)
insert into public.fragrance_notes (fragrance_id, note_id, layer)
select f.id, n.id, rn.layer
from raw_notes rn
join public.fragrances f on f.slug = rn.slug
join all_notes n on n.name = rn.note_name
on conflict (fragrance_id, note_id, layer) do nothing;

with raw_fits(slug, occasion, fit) as (
  values
    ('dolce-gabbana-the-one', 'office', 6),
    ('dolce-gabbana-the-one', 'casual', 7),
    ('dolce-gabbana-the-one', 'gym', 0),
    ('dolce-gabbana-the-one', 'date', 10),
    ('dolce-gabbana-the-one', 'formal', 9),

    ('armani-stronger-with-you-intensely', 'office', 2),
    ('armani-stronger-with-you-intensely', 'casual', 7),
    ('armani-stronger-with-you-intensely', 'gym', 0),
    ('armani-stronger-with-you-intensely', 'date', 10),
    ('armani-stronger-with-you-intensely', 'formal', 6),

    ('french-avenue-liquid-brun', 'office', 3),
    ('french-avenue-liquid-brun', 'casual', 7),
    ('french-avenue-liquid-brun', 'gym', 0),
    ('french-avenue-liquid-brun', 'date', 10),
    ('french-avenue-liquid-brun', 'formal', 7),

    ('rasasi-hawas-ice', 'office', 8),
    ('rasasi-hawas-ice', 'casual', 10),
    ('rasasi-hawas-ice', 'gym', 9),
    ('rasasi-hawas-ice', 'date', 7),
    ('rasasi-hawas-ice', 'formal', 4),

    ('prada-lhomme', 'office', 10),
    ('prada-lhomme', 'casual', 8),
    ('prada-lhomme', 'gym', 5),
    ('prada-lhomme', 'date', 6),
    ('prada-lhomme', 'formal', 8),

    ('ysl-y-edp-intense', 'office', 9),
    ('ysl-y-edp-intense', 'casual', 9),
    ('ysl-y-edp-intense', 'gym', 5),
    ('ysl-y-edp-intense', 'date', 8),
    ('ysl-y-edp-intense', 'formal', 7),

    ('al-haramain-leather-oudh', 'office', 3),
    ('al-haramain-leather-oudh', 'casual', 5),
    ('al-haramain-leather-oudh', 'gym', 0),
    ('al-haramain-leather-oudh', 'date', 9),
    ('al-haramain-leather-oudh', 'formal', 9),

    ('calvin-klein-obsession', 'office', 4),
    ('calvin-klein-obsession', 'casual', 7),
    ('calvin-klein-obsession', 'gym', 0),
    ('calvin-klein-obsession', 'date', 8),
    ('calvin-klein-obsession', 'formal', 6),

    ('valentino-uomo-born-in-roma-green-stravaganza', 'office', 8),
    ('valentino-uomo-born-in-roma-green-stravaganza', 'casual', 9),
    ('valentino-uomo-born-in-roma-green-stravaganza', 'gym', 6),
    ('valentino-uomo-born-in-roma-green-stravaganza', 'date', 7),
    ('valentino-uomo-born-in-roma-green-stravaganza', 'formal', 6),

    ('calvin-klein-eternity-for-men', 'office', 9),
    ('calvin-klein-eternity-for-men', 'casual', 9),
    ('calvin-klein-eternity-for-men', 'gym', 7),
    ('calvin-klein-eternity-for-men', 'date', 5),
    ('calvin-klein-eternity-for-men', 'formal', 6),

    ('burberry-mr-burberry', 'office', 8),
    ('burberry-mr-burberry', 'casual', 8),
    ('burberry-mr-burberry', 'gym', 2),
    ('burberry-mr-burberry', 'date', 8),
    ('burberry-mr-burberry', 'formal', 8),

    ('paco-rabanne-1-million-cologne', 'office', 7),
    ('paco-rabanne-1-million-cologne', 'casual', 9),
    ('paco-rabanne-1-million-cologne', 'gym', 6),
    ('paco-rabanne-1-million-cologne', 'date', 8),
    ('paco-rabanne-1-million-cologne', 'formal', 5),

    ('lattafa-asad', 'office', 4),
    ('lattafa-asad', 'casual', 7),
    ('lattafa-asad', 'gym', 0),
    ('lattafa-asad', 'date', 9),
    ('lattafa-asad', 'formal', 8),

    ('afnan-9pm', 'office', 2),
    ('afnan-9pm', 'casual', 8),
    ('afnan-9pm', 'gym', 0),
    ('afnan-9pm', 'date', 9),
    ('afnan-9pm', 'formal', 5),

    ('pdm-althair', 'office', 3),
    ('pdm-althair', 'casual', 7),
    ('pdm-althair', 'gym', 0),
    ('pdm-althair', 'date', 10),
    ('pdm-althair', 'formal', 8),

    ('paco-rabanne-invictus-victory', 'office', 3),
    ('paco-rabanne-invictus-victory', 'casual', 7),
    ('paco-rabanne-invictus-victory', 'gym', 0),
    ('paco-rabanne-invictus-victory', 'date', 9),
    ('paco-rabanne-invictus-victory', 'formal', 6),

    ('dior-sauvage-elixir', 'office', 4),
    ('dior-sauvage-elixir', 'casual', 6),
    ('dior-sauvage-elixir', 'gym', 0),
    ('dior-sauvage-elixir', 'date', 9),
    ('dior-sauvage-elixir', 'formal', 9),

    ('dior-sauvage-edp', 'office', 7),
    ('dior-sauvage-edp', 'casual', 9),
    ('dior-sauvage-edp', 'gym', 4),
    ('dior-sauvage-edp', 'date', 8),
    ('dior-sauvage-edp', 'formal', 6),

    ('versace-dylan-blue', 'office', 8),
    ('versace-dylan-blue', 'casual', 9),
    ('versace-dylan-blue', 'gym', 7),
    ('versace-dylan-blue', 'date', 7),
    ('versace-dylan-blue', 'formal', 5),

    ('chanel-bleu-de-chanel-edp', 'office', 10),
    ('chanel-bleu-de-chanel-edp', 'casual', 9),
    ('chanel-bleu-de-chanel-edp', 'gym', 5),
    ('chanel-bleu-de-chanel-edp', 'date', 8),
    ('chanel-bleu-de-chanel-edp', 'formal', 8),

    ('versace-pour-homme', 'office', 9),
    ('versace-pour-homme', 'casual', 9),
    ('versace-pour-homme', 'gym', 10),
    ('versace-pour-homme', 'date', 5),
    ('versace-pour-homme', 'formal', 4),

    ('rasasi-hawas-fire', 'office', 7),
    ('rasasi-hawas-fire', 'casual', 9),
    ('rasasi-hawas-fire', 'gym', 6),
    ('rasasi-hawas-fire', 'date', 8),
    ('rasasi-hawas-fire', 'formal', 6),

    ('prada-luna-rossa-black', 'office', 6),
    ('prada-luna-rossa-black', 'casual', 7),
    ('prada-luna-rossa-black', 'gym', 0),
    ('prada-luna-rossa-black', 'date', 10),
    ('prada-luna-rossa-black', 'formal', 8),

    ('tom-ford-ombre-leather', 'office', 4),
    ('tom-ford-ombre-leather', 'casual', 6),
    ('tom-ford-ombre-leather', 'gym', 0),
    ('tom-ford-ombre-leather', 'date', 9),
    ('tom-ford-ombre-leather', 'formal', 9)
)
insert into public.fragrance_occasion_fit (fragrance_id, occasion, fit)
select f.id, rf.occasion, rf.fit
from raw_fits rf
join public.fragrances f on f.slug = rf.slug
on conflict (fragrance_id, occasion) do nothing;
