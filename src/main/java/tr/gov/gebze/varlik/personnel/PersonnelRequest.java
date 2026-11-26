package tr.gov.gebze.varlik.personnel;

public record PersonnelRequest(
        String registrationNumber,
        String firstName,
        String lastName,
        String title,
        Long departmentId,
        Long subUnitId,
        Long roomId,
        String phone,
        String email,
        String tckn
) {
    public PersonnelRequest(
            String registrationNumber,
            String firstName,
            String lastName,
            String title,
            Long departmentId,
            Long subUnitId,
            Long roomId,
            String phone,
            String email
    ) {
        this(registrationNumber, firstName, lastName, title, departmentId, subUnitId, roomId, phone, email, null);
    }
}

