const PREDICT_URL = 'http://localhost:8000/predict';
let chart = null;
let data = []; // Initialize data array to store rows
let selectedDateText = null;

dayjs.extend(dayjs_plugin_dayOfYear);
dayjs.extend(dayjs_plugin_isoWeek);
dayjs.extend(dayjs_plugin_utc);
dayjs.extend(dayjs_plugin_isBetween);
dayjs.extend(dayjs_plugin_timezone);

// Function to send the prediction request
async function getPrediction(data) {
  try {
    const response = await fetch(PREDICT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ data: data })  // FastAPI expects data in this format
    });

    if (!response.ok) {
      throw new Error(`Server responded with ${response.status}`);
    }

    const result = await response.json();
    console.log('Prediction result:', result);
    
    // Create chart if predictions exist
    if (result.prediction && Array.isArray(result.prediction)) {
      createChart(result.prediction, result.baseline_prediction, result.residual_prediction);
    }
    
    return result;

  } catch (error) {
    console.error('Error during prediction:', error);
  }
}

function getChartOptions(title) {
  return {
    responsive: false,
    maintainAspectRatio: false,
    layout: {
      padding: 10
    },
    interaction: {
      intersect: false,
      mode: 'index'
    },
    scales: {
      x: {
        title: {
          display: true,
          text: 'Date & Time'
        },
        ticks: {
          callback: function(value, index, values) {
            return index % 12 === 0 ? this.getLabelForValue(value) : '';
          },
          maxRotation: 45,
          minRotation: 45
        }
      },
      y: {
        title: {
          display: true,
          text: 'Sales ($)'
        }
      }
    },
    plugins: {
      title: {
        display: true,
        text: title
      },
      legend: {
        display: true
      }
    }
  };
}

function createChart(predictions, baselinePredictions, residualPredictions) {
  const ctx = document.getElementById('predictionChart').getContext('2d');
  
  // Destroy existing chart if it exists
  if (chart) {
    chart.destroy();
  }

  // Force canvas to maintain container size
  const container = ctx.canvas.parentElement;
  ctx.canvas.width = container.clientWidth;
  ctx.canvas.height = container.clientHeight;

  // Generate labels from the actual data array which has the correct hours
  const labels = data.map((row) => {
    // Reconstruct the datetime from the UTC hour in the data
    // Find which day this belongs to by counting rows
    const dayIndex = Math.floor(data.indexOf(row) / 17); // Approximate rows per day
    const startDate = dayjs(selectedDateText);
    
    // Use the actual hour from the row to create the label
    const dateTime = dayjs.utc()
      .year(row.year)
      .month(row.month - 1)
      .date(row.dayofmonth)
      .hour(row.hour)
      .minute(0);
    
    // Convert back to PST for display
    return dateTime.subtract(7, 'hour').format('MM/DD HH:mm');
  });

  const datasets = [{
    label: 'Total Forecast',
    data: predictions,
    borderColor: '#D2691E',
    backgroundColor: 'rgba(210, 105, 30, 0.1)',
    borderWidth: 3,
    fill: false
  }];


  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: datasets
    },
    options: getChartOptions(`7-Day Dutch Bros Sales Forecast`)
  });
}

function parseDateIntoColumns(date){
    const d = dayjs(date);

    return{
      hour : d.hour(),
      dayOfMonth : d.date(),
      month : d.month() + 1,
      year : d.year(),
      dayOfWeek : d.day(),
      dayOfYear : d.dayOfYear(),
      weekOfYear : d.isoWeek()
    }
}

function isJuly4th(dateStr) {
  const date = dayjs(dateStr);
  return date.month() === 6 && date.date() === 4; // July 4th
}

function isChristmas(dateStr) {
  const date = dayjs(dateStr);
  return date.month() === 11 && date.date() === 25; // December 25th
}

function isNewYears(dateStr) {
  const date = dayjs(dateStr);
  return date.month() === 0 && date.date() === 1; // January 1st
}

function isMemorialDay(dateStr) {
  const date = dayjs(dateStr);
  if (date.month() !== 4) return false; // Must be May
  const lastMonday = getLastMondayOfMonth(date.year(), 4);
  return date.format('YYYY-MM-DD') === lastMonday;
}

function isLaborDay(dateStr) {
  const date = dayjs(dateStr);
  if (date.month() !== 8) return false; // Must be September
  const firstMonday = getFirstMondayOfMonth(date.year(), 8);
  return date.format('YYYY-MM-DD') === firstMonday;
}

function isThanksgiving(dateStr) {
  const date = dayjs(dateStr);
  if (date.month() !== 10) return false; // Must be November
  const fourthThursday = getFourthThursdayOfMonth(date.year(), 10);
  return date.format('YYYY-MM-DD') === fourthThursday;
}

function getFourthThursdayOfMonth(year, month) {
  // month is 0-based (0 = January)
  let date = dayjs(`${year}-${String(month + 1).padStart(2, '0')}-01`);
  let thursdayCount = 0;

  // iterate through days of the month
  while (date.month() === month) {
    if (date.day() === 4) { // 4 = Thursday
      thursdayCount++;
      if (thursdayCount === 4) {
        return date.format('YYYY-MM-DD');
      }
    }
    date = date.add(1, 'day');
  }

  // In case the month doesn’t have 4 Thursdays (rare but possible)
  return null;
}

function isMLKDay(dateStr) {
  const date = dayjs(dateStr);
  if (date.month() !== 0) return false; // Must be January
  const thirdMonday = getThirdMondayOfMonth(date.year(), 0);
  return date.format('YYYY-MM-DD') === thirdMonday;
}

function isColumbusDay(dateStr) {
  const date = dayjs(dateStr);
  if (date.month() !== 9) return false; // Must be October
  const secondMonday = getSecondMondayOfMonth(date.year(), 9);
  return date.format('YYYY-MM-DD') === secondMonday;
}

function isChristmasWeek(dateStr) {
  const date = dayjs(dateStr);
  const christmas = dayjs(`${date.year()}-12-25`);
  const weekStart = christmas.startOf('week');
  const weekEnd = christmas.endOf('week');
  return date.isBetween(weekStart, weekEnd, null, '[]');
}

function isThanksgivingWeek(dateStr) {
  const date = dayjs(dateStr);
  const thanksgiving = getFourthThursdayOfMonth(date.year(), 10);
  const thankgivingDate = dayjs(thanksgiving);
  const weekStart = thankgivingDate.startOf('week');
  const weekEnd = thankgivingDate.endOf('week');
  return date.isBetween(weekStart, weekEnd, null, '[]');
}

// Helper functions for calculating holiday dates
function getLastMondayOfMonth(year, month) {
  const lastDay = dayjs(`${year}-${String(month + 1).padStart(2, '0')}-01`).endOf('month');
  while (lastDay.day() !== 1) { // 1 = Monday
    lastDay = lastDay.subtract(1, 'day');
  }
  return lastDay.format('YYYY-MM-DD');
}

function getFirstMondayOfMonth(year, month) {
  let date = dayjs(`${year}-${String(month + 1).padStart(2, '0')}-01`);
  while (date.day() !== 1) { // 1 = Monday
    date = date.add(1, 'day');
  }
  return date.format('YYYY-MM-DD');
}

function getSecondMondayOfMonth(year, month) {
  let date = dayjs(`${year}-${String(month + 1).padStart(2, '0')}-01`);
  let mondayCount = 0;
  while (mondayCount < 2) {
    if (date.day() === 1) mondayCount++;
    if (mondayCount < 2) date = date.add(1, 'day');
  }
  return date.format('YYYY-MM-DD');
}

function getThirdMondayOfMonth(year, month) {
  let date = dayjs(`${year}-${String(month + 1).padStart(2, '0')}-01`);
  let mondayCount = 0;
  while (mondayCount < 3) {
    if (date.day() === 1) mondayCount++;
    if (mondayCount < 3) date = date.add(1, 'day');
  }
  return date.format('YYYY-MM-DD');
}

function detectHolidaysInRange(startDateText, days = 7) {
  const holidays = [];
  const holidayEmojis = {
    'Memorial Day': '🎖️',
    'Independence Day': '🎆',
    'Labor Day': '👷',
    'Christmas Day': '🎄',
    'New Years Day': '🎉',
    'Thanksgiving Day': '🦃',
    'MLK Jr Day': '✊',
    'Columbus Day': '🚢',
    'Christmas Week': '🎄',
    'Thanksgiving Week': '🦃'
  };
  
  for (let d = 0; d < days; d++) {
    const currentDay = dayjs(startDateText).add(d, 'day');
    const dateKey = currentDay.format('YYYY-MM-DD');
    
    // Check each holiday
    if (isMemorialDay(dateKey)) holidays.push({ name: 'Memorial Day', date: dateKey, isWeek: false });
    if (isJuly4th(dateKey)) holidays.push({ name: 'Independence Day', date: dateKey, isWeek: false });
    if (isLaborDay(dateKey)) holidays.push({ name: 'Labor Day', date: dateKey, isWeek: false });
    if (isChristmas(dateKey)) holidays.push({ name: 'Christmas Day', date: dateKey, isWeek: false });
    if (isNewYears(dateKey)) holidays.push({ name: 'New Years Day', date: dateKey, isWeek: false });
    if (isThanksgiving(dateKey)) holidays.push({ name: 'Thanksgiving Day', date: dateKey, isWeek: false });
    if (isMLKDay(dateKey)) holidays.push({ name: 'MLK Jr Day', date: dateKey, isWeek: false });
    if (isColumbusDay(dateKey)) holidays.push({ name: 'Columbus Day', date: dateKey, isWeek: false });
  }
  
  // Check for week-long holidays (only add if not already detected)
  for (let d = 0; d < days; d++) {
    const currentDay = dayjs(startDateText).add(d, 'day');
    const dateKey = currentDay.format('YYYY-MM-DD');
    
    if (isChristmasWeek(dateKey) && !holidays.some(h => h.name === 'Christmas Week')) {
      holidays.push({ name: 'Christmas Week', date: dateKey, isWeek: true });
    }
    if (isThanksgivingWeek(dateKey) && !holidays.some(h => h.name === 'Thanksgiving Week')) {
      holidays.push({ name: 'Thanksgiving Week', date: dateKey, isWeek: true });
    }
  }
  
  return holidays;
}

function updateHolidayIndicators(holidays) {
  const container = document.getElementById('holidayIndicators');
  
  const holidayEmojis = {
    'Memorial Day': '🎖️',
    'Independence Day': '🎆',
    'Labor Day': '👷',
    'Christmas Day': '🎄',
    'New Years Day': '🎉',
    'Thanksgiving Day': '🦃',
    'MLK Jr Day': '✊',
    'Columbus Day': '🚢',
    'Christmas Week': '🎄',
    'Thanksgiving Week': '🦃'
  };
  
  if (holidays.length === 0) {
    container.innerHTML = '<p class="no-holidays">No holidays detected in this period</p>';
    return;
  }
  
  container.innerHTML = holidays.map(holiday => `
    <div class="holiday-badge ${holiday.isWeek ? 'holiday-badge-week' : ''}">
      <span class="holiday-badge-icon">${holidayEmojis[holiday.name]}</span>
      <span>${holiday.name}</span>
    </div>
  `).join('');
}

function isValidBusinessHour(datetime) {
  // datetime is already in PST since we create it that way
  const dayOfWeek = datetime.day(); // 0=Sunday, 1=Monday, ..., 6=Saturday
  const hour = datetime.hour();
  const minute = datetime.minute();
  
  // Convert time to minutes for easier comparison
  const timeInMinutes = hour * 60 + minute;
  const startTime = 5 * 60; // 5:00 AM
  
  // Sunday (0) through Thursday (4): 5:00 AM to 9:45 PM
  if (dayOfWeek === 0 || (dayOfWeek >= 1 && dayOfWeek <= 4)) {
    const endTime = 21 * 60 + 45; // 9:45 PM
    return timeInMinutes >= startTime && timeInMinutes <= endTime;
  }
  // Friday (5) and Saturday (6): 5:00 AM to 10:45 PM
  else if (dayOfWeek === 5 || dayOfWeek === 6) {
    const endTime = 22 * 60 + 45; // 10:45 PM
    return timeInMinutes >= startTime && timeInMinutes <= endTime;
  }
  
  return false;
}

function generateSampleData(dateText, holidays = {}, promos = {}){
  selectedDateText = dateText;
  // Parse as PST - assume input is in PST
  const startDate = dayjs(dateText).startOf('day');
  console.log('Start date (PST):', startDate.format());
  const endDate = startDate.add(7, 'day');
  updateEndDate(endDate);

  data = [];
  for(let d = 0; d < 7; d++){
    const currentDay = startDate.add(d, "day");

    for(let h = 0; h < 24; h++) {
      // Create time in PST
      const currentDatePST = currentDay.hour(h).minute(0).second(0);
      
      // Check if this hour is within valid business hours (in PST)
      if (!isValidBusinessHour(currentDatePST)) {
        console.log(`Skipping ${currentDatePST.format('YYYY-MM-DD HH:mm')} - outside business hours`);
        continue; // Skip this hour if outside business hours
      }
      
      // Convert to UTC for the model (PST is UTC-7 or UTC-8 depending on DST)
      // Adding 7 hours to convert PST to UTC (adjust for PDT/PST as needed)
      const currentDateUTC = currentDatePST.add(7, 'hour'); // Simplified UTC conversion
      
      const dateColumns = parseDateIntoColumns(currentDateUTC);
      const dateKey = currentDatePST.format('YYYY-MM-DD'); // Use PST date for holiday checks

      // Create row object with all required features
      const row = {
        hour: dateColumns.hour,
        dayofweek: dateColumns.dayOfWeek,
        month: dateColumns.month,
        year: dateColumns.year,
        dayofyear: dateColumns.dayOfYear,
        dayofmonth: dateColumns.dayOfMonth,
        weekofyear: dateColumns.weekOfYear,
        seasonNum: Math.ceil(dateColumns.month / 3),
        
        // Holiday flags - check if current date matches selected holidays
        memorialDay: holidays.memorialDay && isMemorialDay(dateKey) ? 1 : 0,
        independenceDay: holidays.independenceDay && isJuly4th(dateKey) ? 1 : 0,
        laborDay: holidays.laborDay && isLaborDay(dateKey) ? 1 : 0,
        christmasDay: holidays.christmasDay && isChristmas(dateKey) ? 1 : 0,
        newYearsDay: holidays.newYearsDay && isNewYears(dateKey) ? 1 : 0,
        ThanksgivingDay: holidays.ThanksgivingDay && isThanksgiving(dateKey) ? 1 : 0,
        MLKJrDay: holidays.MLKJrDay && isMLKDay(dateKey) ? 1 : 0,
        ColumbusDay: holidays.ColumbusDay && isColumbusDay(dateKey) ? 1 : 0,
        christmasWeek: holidays.christmasWeek && isChristmasWeek(dateKey) ? 1 : 0,
        thanksgivingWeek: holidays.thanksgivingWeek && isThanksgivingWeek(dateKey) ? 1 : 0,
        
        // Promo flags
        Buck_4_Kids: promos.Buck_4_Kids || 0,
        Drink_One_for_Dane: promos.Drink_One_for_Dane || 0,
        Dutch_Luv: promos.Dutch_Luv || 0,
        Pet_Themed_Drop: promos.Pet_Themed_Drop || 0,
        Other_Drop: promos.Other_Drop || 0,
        Sticker_Drop: promos.Sticker_Drop || 0
      };
      data.push(row);
    }
  }
  
  console.log(`Generated ${data.length} valid business hour records (expected ~119-126 per week)`);
}

function getHolidayStates() {
  // Automatically detect holidays based on current date selection
  if (!selectedDateText) {
    return {
      memorialDay: false,
      independenceDay: false,
      laborDay: false,
      christmasDay: false,
      newYearsDay: false,
      ThanksgivingDay: false,
      MLKJrDay: false,
      ColumbusDay: false,
      christmasWeek: false,
      thanksgivingWeek: false
    };
  }
  
  const detectedHolidays = detectHolidaysInRange(selectedDateText, 7);
  const holidayMap = {
    'Memorial Day': 'memorialDay',
    'Independence Day': 'independenceDay',
    'Labor Day': 'laborDay',
    'Christmas Day': 'christmasDay',
    'New Years Day': 'newYearsDay',
    'Thanksgiving Day': 'ThanksgivingDay',
    'MLK Jr Day': 'MLKJrDay',
    'Columbus Day': 'ColumbusDay',
    'Christmas Week': 'christmasWeek',
    'Thanksgiving Week': 'thanksgivingWeek'
  };
  
  const states = {
    memorialDay: false,
    independenceDay: false,
    laborDay: false,
    christmasDay: false,
    newYearsDay: false,
    ThanksgivingDay: false,
    MLKJrDay: false,
    ColumbusDay: false,
    christmasWeek: false,
    thanksgivingWeek: false
  };
  
  detectedHolidays.forEach(holiday => {
    const key = holidayMap[holiday.name];
    if (key) states[key] = true;
  });
  
  return states;
}

function getPromoStates() {
  return {
    Buck_4_Kids: document.getElementById('Buck_4_Kids')?.checked ? 1 : 0,
    Drink_One_for_Dane: document.getElementById('Drink_One_for_Dane')?.checked ? 1 : 0,
    Dutch_Luv: document.getElementById('Dutch_Luv')?.checked ? 1 : 0,
    Pet_Themed_Drop: document.getElementById('Pet_Themed_Drop')?.checked ? 1 : 0,
    Other_Drop: document.getElementById('Other_Drop')?.checked ? 1 : 0,
    Sticker_Drop: document.getElementById('Sticker_Drop')?.checked ? 1 : 0
  };
}

function setTodaysDate() {
  const startDate = dayjs().startOf('day');
  document.getElementById('startDateOutput').textContent = startDate.format('YYYY-MM-DD HH:mm');
  return startDate.format('YYYY-MM-DD');
}

function updateEndDate(endDate){
  if(endDate) {
    const formatted = endDate.format('YYYY-MM-DD HH:mm');
    document.getElementById('endDateOutput').textContent = formatted;
  }
  else{
    console.log("error parsing end date")
  }
}

function showDateError(message) {
  // Create or update error display
  let errorDiv = document.getElementById('dateError');
  if (!errorDiv) {
    errorDiv = document.createElement('div');
    errorDiv.id = 'dateError';
    errorDiv.style.color = 'red';
    errorDiv.style.marginTop = '10px';
    document.querySelector('.right-side').appendChild(errorDiv);
  }
  errorDiv.textContent = message;
  
  // Clear error after 5 seconds
  setTimeout(() => {
    errorDiv.textContent = '';
  }, 5000);
}

// Initialize date picker
function initializeDatePicker() {
  flatpickr("#datePicker", {
    enableTime: false,
    dateFormat: "Y-m-d",
    defaultDate: new Date(),
    maxDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 365 days from now in milliseconds
    onChange: function(selectedDates, dateStr, instance) {
      if (selectedDates.length > 0) {
        selectedDateText = dateStr;
        document.getElementById('startDateOutput').textContent = dateStr + ' 00:00';
        
        // Detect and display holidays
        const detectedHolidays = detectHolidaysInRange(dateStr, 7);
        updateHolidayIndicators(detectedHolidays);
        
        // Get current states (holidays auto-detected, promos manual)
        const holidays = getHolidayStates();
        const promos = getPromoStates();
        
        // Generate new data and predict
        generateSampleData(dateStr, holidays, promos);
        console.log('Generated data for date:', dateStr, data);
        getPrediction(data);
        console.log(data);
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', async function () {
  console.log("Initializing Dutch Bros Forecasting...");
  
  // Initialize date picker
  initializeDatePicker();
  
  // Set today's date and generate initial data
  const today = setTodaysDate();
  const detectedHolidays = detectHolidaysInRange(today, 7);
  updateHolidayIndicators(detectedHolidays);

  generateSampleData(today);
  console.log('Generated initial data:', data);

  // Get initial prediction
  //getPrediction(data);

  document.getElementById('submitDateButton').addEventListener('click', function (e) {
    const overlay = document.getElementById('predictionOverlay');

    // Run prediction (which triggers chart creation & animation)
    getPrediction(data).then(() => {
      // One frame after the chart starts animating, remove the overlay
      requestAnimationFrame(() => {
        if (overlay) {
          overlay.style.display = 'none';
        }
      });
    });
  });
});