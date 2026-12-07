delete from public.fragrance_notes
where fragrance_id = (
  select id from public.fragrances where slug = 'pdm-althair'
);

with althair_notes(layer, note_name) as (
  values
    ('top', 'Bergamot'),
    ('top', 'Mandarin'),
    ('top', 'Elemi'),
    ('heart', 'Orange Blossom'),
    ('heart', 'Cinnamon'),
    ('heart', 'Cardamom'),
    ('base', 'Vanilla'),
    ('base', 'Guaiac Wood'),
    ('base', 'Praline'),
    ('base', 'Ambroxan')
)
insert into public.fragrance_notes (fragrance_id, note_id, layer)
select f.id, n.id, an.layer
from althair_notes an
join public.fragrances f on f.slug = 'pdm-althair'
join public.notes n on n.name = an.note_name
on conflict (fragrance_id, note_id, layer) do nothing;
