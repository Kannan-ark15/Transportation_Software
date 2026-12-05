const PlaceModel = require('../models/placeModel');

const validateRateCards = (rateCards) => {
    const requiredFields = [
        ['vehicle_type', 'Vehicle Type'],
        ['vehicle_sub_type', 'Vehicle Sub Type'],
        ['vehicle_body_type', 'Vehicle Body Type'],
        ['rcl_freight', 'RCL Freight'],
        ['driver_bata', 'Driver Bata'],
        ['advance', 'Advance'],
        ['unloading', 'Unloading']
    ];

    for (let index = 0; index < rateCards.length; index += 1) {
        const rateCard = rateCards[index];
        if (!rateCard || typeof rateCard !== 'object' || Array.isArray(rateCard)) {
            return `Rate card ${index + 1} must be a valid object`;
        }
        const missing = requiredFields
            .filter(([field]) => rateCard[field] === null || rateCard[field] === undefined || String(rateCard[field]).trim() === '')
            .map(([, label]) => label);
        if (missing.length) {
            return `Rate card ${index + 1} is missing required fields: ${missing.join(', ')}`;
        }

        const invalidAmounts = requiredFields
            .filter(([field]) => ['rcl_freight', 'driver_bata', 'advance', 'unloading'].includes(field))
            .filter(([field]) => !Number.isFinite(Number(rateCard[field])))
            .map(([, label]) => label);
        if (invalidAmounts.length) {
            return `Rate card ${index + 1} has invalid amounts: ${invalidAmounts.join(', ')}`;
        }
    }

    return null;
};

class PlaceController {
    static async createPlace(req, res) {
        try {
            const placeData = { ...req.body };
            const rateCards = Array.isArray(placeData.rate_cards) ? placeData.rate_cards : [];
            delete placeData.rate_cards;

            const rateCardError = validateRateCards(rateCards);
            if (rateCardError) return res.status(400).json({ success: false, message: rateCardError });

            const exists = await PlaceModel.existsCombination(placeData.company_id, placeData.to_place, placeData.product_id);
            if (exists) {
                return res.status(400).json({ success: false, message: 'This Company, To Place and Product combination already exists' });
            }
            const newPlace = await PlaceModel.createWithRateCards(placeData, rateCards);
            res.status(201).json({ success: true, message: 'Place created successfully', data: newPlace });
        } catch (error) {
            console.error('Error creating place:', error);
            res.status(500).json({ success: false, message: 'Error creating place', error: error.message });
        }
    }

    static async getAllPlaces(req, res) {
        try {
            const places = await PlaceModel.findAll();
            res.status(200).json({ success: true, count: places.length, data: places });
        } catch (error) {
            console.error('Error fetching places:', error);
            res.status(500).json({ success: false, message: 'Error fetching places', error: error.message });
        }
    }

    static async getPlaceById(req, res) {
        try {
            const { id } = req.params;
            const place = await PlaceModel.findByIdWithRateCards(id);
            if (!place) return res.status(404).json({ success: false, message: 'Place not found' });
            res.status(200).json({ success: true, data: place });
        } catch (error) {
            console.error('Error fetching place:', error);
            res.status(500).json({ success: false, message: 'Error fetching place', error: error.message });
        }
    }

    static async updatePlace(req, res) {
        try {
            const { id } = req.params;
            const placeData = { ...req.body };
            const rateCards = Array.isArray(placeData.rate_cards) ? placeData.rate_cards : null;
            delete placeData.rate_cards;

            if (rateCards) {
                const rateCardError = validateRateCards(rateCards);
                if (rateCardError) return res.status(400).json({ success: false, message: rateCardError });
            }

            const exists = await PlaceModel.existsCombination(placeData.company_id, placeData.to_place, placeData.product_id, id);
            if (exists) {
                return res.status(400).json({ success: false, message: 'This Company, To Place and Product combination already exists' });
            }
            const updatedPlace = Array.isArray(rateCards)
                ? await PlaceModel.updateWithRateCards(id, placeData, rateCards)
                : await PlaceModel.update(id, placeData);
            res.status(200).json({ success: true, message: 'Place updated successfully', data: updatedPlace });
        } catch (error) {
            console.error('Error updating place:', error);
            res.status(500).json({ success: false, message: 'Error updating place', error: error.message });
        }
    }

    static async deletePlace(req, res) {
        try {
            const { id } = req.params;
            await PlaceModel.delete(id);
            res.status(200).json({ success: true, message: 'Place deleted successfully' });
        } catch (error) {
            console.error('Error deleting place:', error);
            res.status(500).json({ success: false, message: 'Error deleting place', error: error.message });
        }
    }
}

module.exports = PlaceController;
