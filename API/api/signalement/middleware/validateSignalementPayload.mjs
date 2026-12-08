const GPS_COORDS_REGEX = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

// les données nécessaire aux signalements
export const validateSignalementPayload = (req, res, next) => {
  const { dateSignalement, coordonnees, image } = req.body || {};

  if (!dateSignalement || !coordonnees) {
    return res.status(422).json({
      error: 'Unprocessable Entity',
      message: 'dateSignalement and coordonnees are required',
    });
  }

  const parsedDate = new Date(dateSignalement);
  if (Number.isNaN(parsedDate.getTime())) {
    return res.status(422).json({
      error: 'Unprocessable Entity',
      message: 'dateSignalement must be a valid date',
    });
  }

  const match = coordonnees.match(GPS_COORDS_REGEX);
  if (!match) {
    return res.status(422).json({
      error: 'Unprocessable Entity',
      message: 'coordonnees must be in "lat,lon" format',
    });
  }

  const latitude = Number.parseFloat(match[1]);
  const longitude = Number.parseFloat(match[2]);

  const latOk = latitude >= -90 && latitude <= 90;
  const lonOk = longitude >= -180 && longitude <= 180;

  if (!latOk || !lonOk) {
    return res.status(422).json({
      error: 'Unprocessable Entity',
      message: 'coordonnees latitude/longitude out of range',
    });
  }

  if (image !== undefined && image !== null && typeof image !== 'string') {
    return res.status(422).json({
      error: 'Unprocessable Entity',
      message: 'image must be a string or null',
    });
  }

  next();
};
