-- +goose Up
-- Aplicações anteriores e registros sem dados lunares permanecem com fase desconhecida.
ALTER TABLE spray_applications
    ADD COLUMN moon_phase TEXT CHECK (moon_phase IN (
        'new_moon', 'waxing_crescent', 'first_quarter', 'waxing_gibbous',
        'full_moon', 'waning_gibbous', 'last_quarter', 'waning_crescent'
    ));

-- +goose Down
ALTER TABLE spray_applications DROP COLUMN moon_phase;
